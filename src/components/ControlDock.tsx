import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lock,
  Power,
  RotateCcw,
  Sun,
  Unlock,
  Wind,
} from 'lucide-react';
import {
  computePurifierTelemetry,
  DisplayBrightness,
  getAirQualityStatus,
  OperatingMode,
} from '../simulation/airPhysics';
import { INITIAL_PURIFIER_POS, PURIFIER_SPECS } from '../simulation/roomLayout';
import { useDigitalTwinStore } from '../store/useDigitalTwinStore';
import { AirQualityChart } from './AirQualityChart';

type DockTab = 'monitor' | 'control' | 'filter' | 'energy' | 'sandbox';

export function ControlDock() {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('monitor');

  const power = useDigitalTwinStore((s) => s.power);
  const mode = useDigitalTwinStore((s) => s.mode);
  const manualLevel = useDigitalTwinStore((s) => s.manualLevel);
  const brightness = useDigitalTwinStore((s) => s.brightness);
  const childLock = useDigitalTwinStore((s) => s.childLock);
  const pm25 = useDigitalTwinStore((s) => s.pm25);
  const outdoorPm25 = useDigitalTwinStore((s) => s.outdoorPm25);
  const ambientPollutionRate = useDigitalTwinStore((s) => s.ambientPollutionRate);
  const windowOpen = useDigitalTwinStore((s) => s.windowOpen);
  const nightLampOn = useDigitalTwinStore((s) => s.nightLampOn);
  const filterRemainingPct = useDigitalTwinStore((s) => s.filterRemainingPct);
  const sensorCleanDaysLeft = useDigitalTwinStore((s) => s.sensorCleanDaysLeft);
  const clearance = useDigitalTwinStore((s) => s.clearance);
  const showClearanceRing = useDigitalTwinStore((s) => s.showClearanceRing);
  const showAirflowGuide = useDigitalTwinStore((s) => s.showAirflowGuide);
  const dataSource = useDigitalTwinStore((s) => s.dataSource);
  const connectionState = useDigitalTwinStore((s) => s.connectionState);
  const historyRange = useDigitalTwinStore((s) => s.historyRange);
  const history1h = useDigitalTwinStore((s) => s.history1h);
  const history24h = useDigitalTwinStore((s) => s.history24h);
  const history7d = useDigitalTwinStore((s) => s.history7d);

  const setPower = useDigitalTwinStore((s) => s.setPower);
  const setMode = useDigitalTwinStore((s) => s.setMode);
  const setManualLevel = useDigitalTwinStore((s) => s.setManualLevel);
  const setBrightness = useDigitalTwinStore((s) => s.setBrightness);
  const setChildLock = useDigitalTwinStore((s) => s.setChildLock);
  const toggleWindow = useDigitalTwinStore((s) => s.toggleWindow);
  const toggleNightLamp = useDigitalTwinStore((s) => s.toggleNightLamp);
  const setOutdoorPm25 = useDigitalTwinStore((s) => s.setOutdoorPm25);
  const setAmbientPollutionRate = useDigitalTwinStore((s) => s.setAmbientPollutionRate);
  const injectPollutionBurst = useDigitalTwinStore((s) => s.injectPollutionBurst);
  const resetFilter = useDigitalTwinStore((s) => s.resetFilter);
  const markSensorCleaned = useDigitalTwinStore((s) => s.markSensorCleaned);
  const setShowClearanceRing = useDigitalTwinStore((s) => s.setShowClearanceRing);
  const setShowAirflowGuide = useDigitalTwinStore((s) => s.setShowAirflowGuide);
  const setPurifierPosition = useDigitalTwinStore((s) => s.setPurifierPosition);
  const setHistoryRange = useDigitalTwinStore((s) => s.setHistoryRange);
  const setDataSource = useDigitalTwinStore((s) => s.setDataSource);

  // Keyboard shortcut H to toggle Cinema / Zen mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pm25Rounded = Math.round(pm25);
  const aq = getAirQualityStatus(pm25Rounded);
  const telemetry = computePurifierTelemetry({
    power,
    mode,
    manualLevel,
    pm25,
    isClearanceViolated: clearance.isViolated,
  });

  const activeHistory =
    historyRange === '1h' ? history1h : historyRange === '24h' ? history24h : history7d;

  const filterMonthsEstimate = ((filterRemainingPct / 100) * 9).toFixed(1);

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(980px,95vw)] pointer-events-none flex flex-col items-center"
    >
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="pointer-events-auto mb-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAF8F5]/95 border border-stone-200 text-xs font-medium text-stone-700 hover:text-stone-900 shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
        aria-expanded={!collapsed}
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {!collapsed && (
        <section
          aria-label="Air purifier monitoring and control dock"
          className="pointer-events-auto w-full bg-[#FAF8F5]/95 border border-stone-200 rounded-xl shadow-md overflow-hidden"
        >
          {/* Top Live Summary Strip + Quick Controls */}
          <div className="px-4 py-3 border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-4">
            {/* PM2.5 + Status + Placement Clearance */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-2.5 h-8 rounded-sm shrink-0"
                  style={{ backgroundColor: power ? aq.hex : '#A8A29E' }}
                  aria-hidden="true"
                />
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-display font-bold font-mono-tabular text-stone-900">
                      {pm25Rounded}
                    </span>
                    <span className="text-xs text-stone-500">µg/m³ PM2.5</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className={`font-medium ${aq.textColorClass}`}>{aq.label}</span>
                    <span className="text-stone-400" aria-hidden="true">·</span>
                    <span className="text-stone-500">{aq.labelId}</span>
                  </div>
                </div>
              </div>

              <div className="h-7 w-px bg-stone-200 hidden sm:block" aria-hidden="true" />

              {/* Spatial 20 cm Clearance Readout */}
              <div className="text-xs">
                <div className="text-stone-500">Wall &amp; Furniture Clearance</div>
                <div
                  className={`font-mono-tabular font-medium ${
                    clearance.isViolated ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {clearance.minDistanceCm} cm ·{' '}
                  {clearance.isViolated
                    ? `Too close to ${clearance.nearestTarget} (<20 cm)`
                    : `Clear (${clearance.nearestTarget})`}
                </div>
              </div>
            </div>

            {/* Quick Airflow + Power + Mode Segmented Switch */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAirflowGuide(!showAirflowGuide)}
                aria-pressed={showAirflowGuide}
                className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showAirflowGuide
                    ? 'bg-[#0284C7]/10 text-[#0369A1] border-[#0284C7]/30 hover:bg-[#0284C7]/15'
                    : 'bg-stone-100 text-stone-600 border-stone-200 hover:text-stone-900'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span>{showAirflowGuide ? 'Airflow On' : 'Airflow Off'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPower(!power)}
                disabled={childLock}
                title={childLock ? 'Unlock Child Lock to toggle power' : 'Toggle Power'}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  power
                    ? 'bg-[#2F7D5B] text-white hover:bg-[#26684B]'
                    : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{power ? 'Power On' : 'Standby'}</span>
              </button>

              <div className="flex items-center gap-1 p-1 bg-stone-200/75 rounded-lg">
                {(['auto', 'sleep', 'manual'] as OperatingMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={childLock}
                    onClick={() => setMode(m)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      power && mode === m
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {m === 'auto' ? 'Auto' : m === 'sleep' ? 'Sleep' : 'Manual'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 5 Module Tabs */}
          <div className="px-4 pt-2 border-b border-stone-200/80 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="flex items-center gap-5" role="tablist">
              {(
                [
                  { id: 'monitor', label: 'Air Quality' },
                  { id: 'control', label: 'Device Control' },
                  { id: 'filter', label: 'Filter & Care' },
                  { id: 'energy', label: 'Energy & CADR' },
                  { id: 'sandbox', label: 'Simulation Sandbox' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'border-[#2F7D5B] text-stone-900'
                      : 'border-transparent text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="pb-2 hidden md:flex items-center gap-3 text-xs text-stone-600 whitespace-nowrap shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1 bg-[#EA580C] inline-block" aria-hidden="true" />
                <span>360° Intake (Masuk)</span>
              </span>
              <span className="text-stone-300" aria-hidden="true">/</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1 bg-[#0284C7] inline-block" aria-hidden="true" />
                <span>Clean Exhaust (Keluar)</span>
              </span>
            </div>
          </div>

          {/* Active Module Content */}
          <div className="p-4">
            {activeTab === 'monitor' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-5 flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-white border border-stone-200/80 rounded-lg">
                      <div className="text-xs text-stone-500">Laser Sensor PM2.5</div>
                      <div className="mt-1 text-xl font-display font-bold font-mono-tabular text-stone-900">
                        {pm25Rounded} <span className="text-xs font-normal text-stone-500">µg/m³</span>
                      </div>
                    </div>
                    <div className="p-3 bg-white border border-stone-200/80 rounded-lg">
                      <div className="text-xs text-stone-500">Room Volume</div>
                      <div className="mt-1 text-xl font-display font-bold font-mono-tabular text-stone-900">
                        33.6 <span className="text-xs font-normal text-stone-500">m³ (3×4 m)</span>
                      </div>
                    </div>
                  </div>

                  {/* AQI Threshold Legend (Never color-only) */}
                  <div className="grid grid-cols-4 gap-1.5 text-[11px] text-stone-600">
                    <div className="px-2 py-1.5 bg-white border border-stone-200/80 rounded">
                      <div className="font-medium text-[#15803D]">Good</div>
                      <div className="font-mono-tabular text-stone-500">1–35</div>
                    </div>
                    <div className="px-2 py-1.5 bg-white border border-stone-200/80 rounded">
                      <div className="font-medium text-[#A16207]">Moderate</div>
                      <div className="font-mono-tabular text-stone-500">36–75</div>
                    </div>
                    <div className="px-2 py-1.5 bg-white border border-stone-200/80 rounded">
                      <div className="font-medium text-[#C2410C]">Light</div>
                      <div className="font-mono-tabular text-stone-500">76–150</div>
                    </div>
                    <div className="px-2 py-1.5 bg-white border border-stone-200/80 rounded">
                      <div className="font-medium text-[#B91C1C]">Heavy</div>
                      <div className="font-mono-tabular text-stone-500">&gt;150</div>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-7">
                  <AirQualityChart
                    points={activeHistory}
                    range={historyRange}
                    onRangeChange={setHistoryRange}
                  />
                </div>
              </div>
            )}

            {activeTab === 'control' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Manual Fan Level */}
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-stone-800">Manual Fan Speed</span>
                    <span className="text-xs font-mono-tabular text-stone-500">
                      {mode === 'manual' && power ? `Level ${manualLevel}` : mode === 'sleep' ? 'Sleep ~19 dB' : 'Auto Curve'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 2, 3] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        disabled={childLock}
                        onClick={() => setManualLevel(lvl)}
                        className={`py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          power && mode === 'manual' && manualLevel === lvl
                            ? 'bg-[#2F7D5B] text-white border-[#2F7D5B]'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        Level {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Display Brightness */}
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-stone-800">LED Ring Brightness</span>
                    <span className="text-xs text-stone-500 capitalize">{brightness}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['bright', 'dim', 'off'] as DisplayBrightness[]).map((b) => (
                      <button
                        key={b}
                        type="button"
                        disabled={childLock}
                        onClick={() => setBrightness(b)}
                        className={`py-2 text-xs font-medium rounded-md border transition-colors capitalize cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          brightness === b
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Child Lock */}
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-stone-800">Physical Child Lock</span>
                    <span className="text-xs text-stone-500">
                      {childLock ? 'Locked' : 'Unlocked'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChildLock(!childLock)}
                    className={`w-full py-2 px-4 text-xs font-medium rounded-md border flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      childLock
                        ? 'bg-amber-600 text-white border-amber-600 hover:bg-amber-700'
                        : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {childLock ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{childLock ? 'Disable Child Lock' : 'Enable Child Lock'}</span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'filter' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-stone-800">
                        3-in-1 HEPA Filter Remaining
                      </div>
                      <div className="text-xs text-stone-500">
                        Estimated {filterMonthsEstimate} months remaining (6–12 mo cycle)
                      </div>
                    </div>
                    <span className="text-lg font-display font-bold font-mono-tabular text-stone-900">
                      {filterRemainingPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2F7D5B] transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, filterRemainingPct))}%` }}
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={resetFilter}
                      className="px-3.5 py-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 rounded-md flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Filter</span>
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-stone-800">
                        Laser Particle Sensor Maintenance
                      </div>
                      <div className="text-xs text-stone-500">
                        Recommended optical lens cleaning every 6 months
                      </div>
                    </div>
                    <span className="text-lg font-display font-bold font-mono-tabular text-stone-900">
                      {sensorCleanDaysLeft} <span className="text-xs font-normal text-stone-500">days</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span>Intake &amp; laser chamber clear</span>
                    <button
                      type="button"
                      onClick={markSensorCleaned}
                      className="px-3.5 py-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 rounded-md transition-colors cursor-pointer"
                    >
                      Mark Cleaned
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'energy' && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg">
                  <div className="text-xs text-stone-500">Real-Time Power Draw</div>
                  <div className="mt-1 text-xl font-display font-bold font-mono-tabular text-stone-900">
                    {telemetry.powerWatts} <span className="text-xs font-normal text-stone-500">W</span>
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">
                    Range: 1.4 W standby – 27 W max
                  </div>
                </div>

                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg">
                  <div className="text-xs text-stone-500">Effective CADR</div>
                  <div className="mt-1 text-xl font-display font-bold font-mono-tabular text-stone-900">
                    {telemetry.effectiveCadrM3H}{' '}
                    <span className="text-xs font-normal text-stone-500">m³/h</span>
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">
                    Intake efficiency: {telemetry.placementEfficiencyPct}%
                  </div>
                </div>

                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg">
                  <div className="text-xs text-stone-500">Acoustic Noise</div>
                  <div className="mt-1 text-xl font-display font-bold font-mono-tabular text-stone-900">
                    {telemetry.noiseDb > 0 ? telemetry.noiseDb : '0.0'}{' '}
                    <span className="text-xs font-normal text-stone-500">dB(A)</span>
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">
                    Sleep baseline ~18.8 dB
                  </div>
                </div>

                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg">
                  <div className="text-xs text-stone-500">Clean 12 m² Room ETA</div>
                  <div className="mt-1 text-xl font-display font-bold font-mono-tabular text-stone-900">
                    {telemetry.estimatedCleanMinutes === null
                      ? 'Off'
                      : telemetry.estimatedCleanMinutes === 0
                      ? 'Clean'
                      : `${telemetry.estimatedCleanMinutes} min`}
                  </div>
                  <div className="mt-1 text-[11px] text-stone-500">
                    Target: &le;12 µg/m³ baseline
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'sandbox' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Simulation Mode & Window / Lamp Controls */}
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-stone-800">Environment &amp; Source</span>
                    <span className="font-mono-tabular text-stone-500">
                      {connectionState === 'connected' ? 'Live IoT' : 'Physics Sim'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDataSource('simulation')}
                      className={`py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        dataSource === 'simulation'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-stone-50 text-stone-700 border-stone-200'
                      }`}
                    >
                      Simulator
                    </button>
                    <button
                      type="button"
                      onClick={() => setDataSource('iot')}
                      className={`py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        dataSource === 'iot'
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-stone-50 text-stone-700 border-stone-200'
                      }`}
                    >
                      Live IoT
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={toggleWindow}
                      className={`py-2 px-3 text-xs font-medium rounded border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        windowOpen
                          ? 'bg-[#2F7D5B] text-white border-[#2F7D5B]'
                          : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <Wind className="w-3.5 h-3.5" />
                      <span>{windowOpen ? 'Window Open' : 'Window Closed'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleNightLamp}
                      className={`py-2 px-3 text-xs font-medium rounded border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        nightLampOn
                          ? 'bg-amber-500/15 text-amber-900 border-amber-400/50'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>{nightLampOn ? 'Lamp On' : 'Lamp Off'}</span>
                    </button>
                  </div>
                </div>

                {/* Pollution Injection & Outdoor AQI */}
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col gap-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="pollution-rate" className="font-medium text-stone-800">
                      Pollution Source Rate
                    </label>
                    <span className="font-mono-tabular text-stone-500">
                      +{ambientPollutionRate.toFixed(2)} µg/m³/s
                    </span>
                  </div>
                  <input
                    id="pollution-rate"
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.05"
                    value={ambientPollutionRate}
                    onChange={(e) => setAmbientPollutionRate(Number(e.target.value))}
                    className="w-full"
                  />
                  <div className="flex items-center justify-between text-xs mt-0.5">
                    <label htmlFor="outdoor-pm" className="text-stone-600">
                      Outdoor PM2.5
                    </label>
                    <span className="font-mono-tabular text-stone-600">{outdoorPm25} µg/m³</span>
                  </div>
                  <input
                    id="outdoor-pm"
                    type="range"
                    min="10"
                    max="220"
                    step="2"
                    value={outdoorPm25}
                    onChange={(e) => setOutdoorPm25(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                {/* Instant Test Bursts & Clearance Helper */}
                <div className="p-3.5 bg-white border border-stone-200/80 rounded-lg flex flex-col justify-between gap-2.5">
                  <div className="text-xs font-medium text-stone-800">
                    What-If Test Bursts &amp; Placement
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => injectPollutionBurst(55)}
                      className="py-1.5 px-2 text-xs font-medium bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded transition-colors cursor-pointer"
                    >
                      +55 Dust Spike
                    </button>
                    <button
                      type="button"
                      onClick={() => injectPollutionBurst(135)}
                      className="py-1.5 px-2 text-xs font-medium bg-red-50 hover:bg-red-100 text-red-900 border border-red-200 rounded transition-colors cursor-pointer"
                    >
                      +135 Smoke Burst
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showClearanceRing}
                        onChange={(e) => setShowClearanceRing(e.target.checked)}
                        className="rounded border-stone-300 accent-[#2F7D5B]"
                      />
                      <span>Show 20 cm ring</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setPurifierPosition(INITIAL_PURIFIER_POS.x, INITIAL_PURIFIER_POS.z)
                      }
                      className="px-2.5 py-1 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded border border-stone-200 transition-colors cursor-pointer"
                    >
                      Reset Spot
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="sm:hidden px-4 py-2 border-t border-stone-200/80 bg-stone-100/70 text-[11px] text-stone-600 flex flex-col gap-0.5">
            <div>
              Dibuat oleh : <span className="font-semibold text-stone-900">MUH. ANUGRAH NASIR</span>
            </div>
            <div>Dibimbing oleh : 1. Ibu Fatmawati Sabur · 2. Pak Ucok</div>
          </div>
        </section>
      )}
    </div>
  );
}
