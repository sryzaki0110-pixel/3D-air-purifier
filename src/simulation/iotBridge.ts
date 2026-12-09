import { DisplayBrightness, OperatingMode } from './airPhysics';

export type ConnectionState = 'simulation' | 'connecting' | 'connected' | 'error';

export interface IotTelemetryPayload {
  pm25?: number;
  power?: boolean;
  mode?: OperatingMode;
  manualLevel?: 1 | 2 | 3;
  brightness?: DisplayBrightness;
  childLock?: boolean;
  filterRemainingPct?: number;
}

export interface IotCommandPayload {
  type: 'command';
  model: 'AC-M18-SC';
  action: 'set_power' | 'set_mode' | 'set_level' | 'set_brightness' | 'set_child_lock' | 'reset_filter';
  value: boolean | string | number;
}

export class IotWebSocketBridge {
  private socket: WebSocket | null = null;
  private onTelemetry: (data: IotTelemetryPayload) => void;
  private onStatusChange: (status: ConnectionState, message?: string) => void;

  constructor(
    onTelemetry: (data: IotTelemetryPayload) => void,
    onStatusChange: (status: ConnectionState, message?: string) => void,
  ) {
    this.onTelemetry = onTelemetry;
    this.onStatusChange = onStatusChange;
  }

  connect(url: string) {
    this.disconnect();
    const trimmed = url.trim();
    if (!trimmed) {
      this.onStatusChange('error', 'WebSocket URL is required.');
      return;
    }

    try {
      this.onStatusChange('connecting', `Connecting to ${trimmed}...`);
      const ws = new WebSocket(trimmed);
      this.socket = ws;

      const timeout = window.setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          ws.close();
          this.onStatusChange('error', 'Connection timed out. Falling back to simulation.');
        }
      }, 4500);

      ws.onopen = () => {
        window.clearTimeout(timeout);
        this.onStatusChange('connected', `Connected to ${trimmed}`);
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data));
          const payload: IotTelemetryPayload = {};
          if (typeof parsed.pm25 === 'number') payload.pm25 = parsed.pm25;
          if (typeof parsed.power === 'boolean') payload.power = parsed.power;
          if (parsed.mode === 'auto' || parsed.mode === 'sleep' || parsed.mode === 'manual') {
            payload.mode = parsed.mode;
          }
          if (parsed.manualLevel === 1 || parsed.manualLevel === 2 || parsed.manualLevel === 3) {
            payload.manualLevel = parsed.manualLevel;
          }
          if (parsed.brightness === 'bright' || parsed.brightness === 'dim' || parsed.brightness === 'off') {
            payload.brightness = parsed.brightness;
          }
          if (typeof parsed.childLock === 'boolean') payload.childLock = parsed.childLock;
          if (typeof parsed.filterRemainingPct === 'number') {
            payload.filterRemainingPct = parsed.filterRemainingPct;
          }
          this.onTelemetry(payload);
        } catch {
          // Ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        window.clearTimeout(timeout);
        this.onStatusChange('error', 'Unable to reach IoT WebSocket bridge.');
      };

      ws.onclose = () => {
        window.clearTimeout(timeout);
        if (this.socket === ws) {
          this.socket = null;
          this.onStatusChange('simulation', 'Disconnected. Physics simulator active.');
        }
      };
    } catch {
      this.onStatusChange('error', 'Invalid WebSocket endpoint URL.');
    }
  }

  sendCommand(cmd: IotCommandPayload) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(cmd));
    }
  }

  disconnect() {
    if (this.socket) {
      const ws = this.socket;
      this.socket = null;
      ws.close();
    }
    this.onStatusChange('simulation', 'Physics simulator active.');
  }
}
