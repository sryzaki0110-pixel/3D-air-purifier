import { create } from 'zustand';
import {
  computePurifierTelemetry,
  DisplayBrightness,
  OperatingMode,
  stepRoomAirPhysics,
} from '../simulation/airPhysics';
import {
  ConnectionState,
  IotCommandPayload,
  IotTelemetryPayload,
  IotWebSocketBridge,
} from '../simulation/iotBridge';
import {
  ClearanceResult,
  constrainPurifierPosition,
  evaluateClearance,
  INITIAL_PURIFIER_POS,
  PURIFIER_SPECS,
} from '../simulation/roomLayout';

export type CameraPreset = 'isometric' | 'purifier' | 'top' | 'window';
export type HistoryRange = '1h' | '24h' | '7d';

export interface HistoryPoint {
  label: string;
  pm25: number;
}

interface PersistedState {
  filterRemainingPct: number;
  sensorCleanDaysLeft: number;
  purifierPos: { x: number; z: number };
}

const STORAGE_KEY = 'xiaomi_ac_m18_sc_twin_v1';

function loadPersisted(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        filterRemainingPct:
          typeof parsed.filterRemainingPct === 'number'
            ? Math.max(0, Math.min(100, parsed.filterRemainingPct))
            : 84.6,
        sensorCleanDaysLeft:
          typeof parsed.sensorCleanDaysLeft === 'number'
            ? Math.max(0, Math.min(180, parsed.sensorCleanDaysLeft))
            : 142,
        purifierPos:
          parsed.purifierPos &&
          typeof parsed.purifierPos.x === 'number' &&
          typeof parsed.purifierPos.z === 'number'
            ? constrainPurifierPosition(parsed.purifierPos.x, parsed.purifierPos.z)
            : INITIAL_PURIFIER_POS,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    filterRemainingPct: 84.6,
    sensorCleanDaysLeft: 142,
    purifierPos: INITIAL_PURIFIER_POS,
  };
}

function savePersisted(next: PersistedState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function generateInitial1hHistory(currentPm25: number): HistoryPoint[] {
  const points: HistoryPoint[] = [];
  const now = new Date();
  for (let i = 23; i >= 0; i--) {
    const t = new Date(now.getTime() - i * 2.5 * 60_000);
    const label = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
    const wave = Math.sin(i * 0.45) * 6 + Math.cos(i * 0.25) * 4;
    const val = i === 0 ? currentPm25 : Math.max(8, Math.round(24 + wave + (i > 15 ? 18 : 0)));
    points.push({ label, pm25: val });
  }
  return points;
}

const HISTORY_24H: HistoryPoint[] = [
  { label: '00:00', pm25: 18 },
  { label: '02:00', pm25: 14 },
  { label: '04:00', pm25: 12 },
  { label: '06:00', pm25: 19 },
  { label: '08:00', pm25: 44 },
  { label: '10:00', pm25: 58 },
  { label: '12:00', pm25: 39 },
  { label: '14:00', pm25: 28 },
  { label: '16:00', pm25: 33 },
  { label: '18:00', pm25: 68 },
  { label: '20:00', pm25: 42 },
  { label: '22:00', pm25: 22 },
];

const HISTORY_7D: HistoryPoint[] = [
  { label: 'Thu', pm25: 31 },
  { label: 'Fri', pm25: 45 },
  { label: 'Sat', pm25: 62 },
  { label: 'Sun', pm25: 29 },
  { label: 'Mon', pm25: 24 },
  { label: 'Tue', pm25: 37 },
  { label: 'Wed', pm25: 21 },
];

export interface DigitalTwinState {
  // Mode & IoT Bridge
  dataSource: 'simulation' | 'iot';
  connectionState: ConnectionState;
  connectionMessage: string;
  wsEndpoint: string;

  // Device State (AC-M18-SC)
  power: boolean;
  mode: OperatingMode;
  manualLevel: 1 | 2 | 3;
  brightness: DisplayBrightness;
  childLock: boolean;

  // Environmental & Sensor Metrics
  pm25: number;
  outdoorPm25: number;
  ambientPollutionRate: number; // manual slider injection (0 to 1.5 µg/m³/s)
  windowOpen: boolean;
  nightLampOn: boolean;
  filterRemainingPct: number;
  sensorCleanDaysLeft: number;

  // Spatial Placement & Clearance
  purifierPos: { x: number; z: number };
  clearance: ClearanceResult;
  showClearanceRing: boolean;
  showAirflowGuide: boolean;
  isDraggingPurifier: boolean;

  // Camera & HUD
  cameraPreset: CameraPreset;
  cameraRequestNonce: number;
  historyRange: HistoryRange;
  history1h: HistoryPoint[];
  history24h: HistoryPoint[];
  history7d: HistoryPoint[];

  // Actions
  setPower: (power: boolean) => void;
  setMode: (mode: OperatingMode) => void;
  setManualLevel: (level: 1 | 2 | 3) => void;
  setBrightness: (brightness: DisplayBrightness) => void;
  setChildLock: (locked: boolean) => void;
  toggleWindow: () => void;
  toggleNightLamp: () => void;
  setOutdoorPm25: (val: number) => void;
  setAmbientPollutionRate: (rate: number) => void;
  injectPollutionBurst: (deltaPm25: number) => void;
  resetFilter: () => void;
  markSensorCleaned: () => void;
  setPurifierPosition: (x: number, z: number) => void;
  setDraggingPurifier: (dragging: boolean) => void;
  setShowClearanceRing: (show: boolean) => void;
  setShowAirflowGuide: (show: boolean) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setHistoryRange: (range: HistoryRange) => void;
  setDataSource: (source: 'simulation' | 'iot') => void;
  setWsEndpoint: (url: string) => void;
  connectIotBridge: (url: string) => void;
  disconnectIotBridge: () => void;
  stepSimulation: (dtSeconds: number) => void;
}

const persisted = loadPersisted();
const initialPm25 = 22;
const initialClearance = evaluateClearance(persisted.purifierPos.x, persisted.purifierPos.z);

let iotBridgeInstance: IotWebSocketBridge | null = null;
let historyAccumSec = 0;

function sendIfConnected(cmd: IotCommandPayload) {
  iotBridgeInstance?.sendCommand(cmd);
}

export const useDigitalTwinStore = create<DigitalTwinState>((set, get) => ({
  dataSource: 'simulation',
  connectionState: 'simulation',
  connectionMessage: 'Physics simulator active (33.6 m³ room)',
  wsEndpoint: 'ws://localhost:8123/api/websocket',

  power: true,
  mode: 'auto',
  manualLevel: 2,
  brightness: 'bright',
  childLock: false,

  pm25: initialPm25,
  outdoorPm25: 78,
  ambientPollutionRate: 0,
  windowOpen: false,
  nightLampOn: true,
  filterRemainingPct: persisted.filterRemainingPct,
  sensorCleanDaysLeft: persisted.sensorCleanDaysLeft,

  purifierPos: persisted.purifierPos,
  clearance: initialClearance,
  showClearanceRing: true,
  showAirflowGuide: true,
  isDraggingPurifier: false,

  cameraPreset: 'isometric',
  cameraRequestNonce: 0,
  historyRange: '1h',
  history1h: generateInitial1hHistory(initialPm25),
  history24h: HISTORY_24H,
  history7d: HISTORY_7D,

  setPower: (power) => {
    if (get().childLock) return;
    set({ power });
    sendIfConnected({ type: 'command', model: 'AC-M18-SC', action: 'set_power', value: power });
  },

  setMode: (mode) => {
    if (get().childLock) return;
    set({ mode, power: true });
    sendIfConnected({ type: 'command', model: 'AC-M18-SC', action: 'set_mode', value: mode });
  },

  setManualLevel: (manualLevel) => {
    if (get().childLock) return;
    set({ manualLevel, mode: 'manual', power: true });
    sendIfConnected({ type: 'command', model: 'AC-M18-SC', action: 'set_level', value: manualLevel });
  },

  setBrightness: (brightness) => {
    if (get().childLock) return;
    set({ brightness });
    sendIfConnected({ type: 'command', model: 'AC-M18-SC', action: 'set_brightness', value: brightness });
  },

  setChildLock: (childLock) => {
    set({ childLock });
    sendIfConnected({ type: 'command', model: 'AC-M18-SC', action: 'set_child_lock', value: childLock });
  },

  toggleWindow: () => set((s) => ({ windowOpen: !s.windowOpen })),
  toggleNightLamp: () => set((s) => ({ nightLampOn: !s.nightLampOn })),
  setOutdoorPm25: (outdoorPm25) => set({ outdoorPm25 }),
  setAmbientPollutionRate: (ambientPollutionRate) => set({ ambientPollutionRate }),

  injectPollutionBurst: (deltaPm25) => {
    set((s) => {
      const next = Math.max(2, Math.min(350, Math.round(s.pm25 + deltaPm25)));
      const now = new Date();
      const label = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const updated1h = [...s.history1h.slice(1), { label, pm25: next }];
      return { pm25: next, history1h: updated1h };
    });
  },

  resetFilter: () => {
    const s = get();
    savePersisted({
      filterRemainingPct: 100,
      sensorCleanDaysLeft: s.sensorCleanDaysLeft,
      purifierPos: s.purifierPos,
    });
    set({ filterRemainingPct: 100 });
    sendIfConnected({ type: 'command', model: 'AC-M18-SC', action: 'reset_filter', value: true });
  },

  markSensorCleaned: () => {
    const s = get();
    savePersisted({
      filterRemainingPct: s.filterRemainingPct,
      sensorCleanDaysLeft: PURIFIER_SPECS.sensorCleanIntervalDays,
      purifierPos: s.purifierPos,
    });
    set({ sensorCleanDaysLeft: PURIFIER_SPECS.sensorCleanIntervalDays });
  },

  setPurifierPosition: (rawX, rawZ) => {
    const pos = constrainPurifierPosition(rawX, rawZ);
    const clearance = evaluateClearance(pos.x, pos.z);
    const s = get();
    savePersisted({
      filterRemainingPct: s.filterRemainingPct,
      sensorCleanDaysLeft: s.sensorCleanDaysLeft,
      purifierPos: pos,
    });
    set({ purifierPos: pos, clearance });
  },

  setDraggingPurifier: (isDraggingPurifier) => set({ isDraggingPurifier }),
  setShowClearanceRing: (showClearanceRing) => set({ showClearanceRing }),
  setShowAirflowGuide: (showAirflowGuide) => set({ showAirflowGuide }),

  setCameraPreset: (cameraPreset) =>
    set((s) => ({ cameraPreset, cameraRequestNonce: s.cameraRequestNonce + 1 })),

  setHistoryRange: (historyRange) => set({ historyRange }),

  setDataSource: (dataSource) => {
    if (dataSource === 'simulation') {
      iotBridgeInstance?.disconnect();
      set({
        dataSource: 'simulation',
        connectionState: 'simulation',
        connectionMessage: 'Physics simulator active (33.6 m³ room)',
      });
    } else {
      set({ dataSource: 'iot' });
    }
  },

  setWsEndpoint: (wsEndpoint) => set({ wsEndpoint }),

  connectIotBridge: (url) => {
    if (!iotBridgeInstance) {
      iotBridgeInstance = new IotWebSocketBridge(
        (payload: IotTelemetryPayload) => {
          set((prev) => ({
            pm25: payload.pm25 ?? prev.pm25,
            power: payload.power ?? prev.power,
            mode: payload.mode ?? prev.mode,
            manualLevel: payload.manualLevel ?? prev.manualLevel,
            brightness: payload.brightness ?? prev.brightness,
            childLock: payload.childLock ?? prev.childLock,
            filterRemainingPct: payload.filterRemainingPct ?? prev.filterRemainingPct,
          }));
        },
        (connectionState, message) => {
          set({
            connectionState,
            connectionMessage: message ?? '',
            dataSource: connectionState === 'connected' ? 'iot' : get().dataSource,
          });
        },
      );
    }
    set({ wsEndpoint: url, dataSource: 'iot' });
    iotBridgeInstance.connect(url);
  },

  disconnectIotBridge: () => {
    iotBridgeInstance?.disconnect();
    set({
      dataSource: 'simulation',
      connectionState: 'simulation',
      connectionMessage: 'Physics simulator active (33.6 m³ room)',
    });
  },

  stepSimulation: (dtSeconds) => {
    const s = get();
    if (s.connectionState === 'connected' && s.dataSource === 'iot') {
      return; // Live IoT drives PM2.5 when connected
    }

    const telemetry = computePurifierTelemetry({
      power: s.power,
      mode: s.mode,
      manualLevel: s.manualLevel,
      pm25: s.pm25,
      isClearanceViolated: s.clearance.isViolated,
    });

    const nextPm25 = stepRoomAirPhysics({
      currentPm25: s.pm25,
      outdoorPm25: s.outdoorPm25,
      windowOpen: s.windowOpen,
      effectiveCadrM3H: telemetry.effectiveCadrM3H,
      ambientSourceUgM3PerSec: s.ambientPollutionRate,
      dtSeconds,
    });

    // Subtle filter wear proportional to fan speed and PM2.5 load
    const wearDelta =
      s.power && telemetry.effectiveFanRpmRatio > 0
        ? (dtSeconds / 3600) *
          (100 / PURIFIER_SPECS.filterCapacityHours) *
          (0.6 + telemetry.effectiveFanRpmRatio * (1 + s.pm25 / 120)) *
          60 // accelerated slightly so wear is observable over prolonged sessions
        : 0;

    const nextFilter = Math.max(0, s.filterRemainingPct - wearDelta);

    historyAccumSec += dtSeconds;
    let nextHistory1h = s.history1h;
    if (historyAccumSec >= 4.0) {
      historyAccumSec = 0;
      const now = new Date();
      const label = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      nextHistory1h = [...s.history1h.slice(1), { label, pm25: Math.round(nextPm25) }];
    }

    set({
      pm25: nextPm25,
      filterRemainingPct: nextFilter,
      history1h: nextHistory1h,
    });
  },
}));
