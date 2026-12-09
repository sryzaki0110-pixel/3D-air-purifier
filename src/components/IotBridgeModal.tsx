import { useState } from 'react';
import { X } from 'lucide-react';
import { useDigitalTwinStore } from '../store/useDigitalTwinStore';

interface IotBridgeModalProps {
  open: boolean;
  onClose: () => void;
}

export function IotBridgeModal({ open, onClose }: IotBridgeModalProps) {
  const wsEndpoint = useDigitalTwinStore((s) => s.wsEndpoint);
  const connectionState = useDigitalTwinStore((s) => s.connectionState);
  const connectionMessage = useDigitalTwinStore((s) => s.connectionMessage);
  const connectIotBridge = useDigitalTwinStore((s) => s.connectIotBridge);
  const disconnectIotBridge = useDigitalTwinStore((s) => s.disconnectIotBridge);

  const [urlInput, setUrlInput] = useState(wsEndpoint);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="iot-bridge-title"
    >
      <div className="w-full max-w-md bg-[#FAF8F5] border border-stone-200 rounded-xl shadow-lg p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="iot-bridge-title" className="text-lg font-display font-semibold text-stone-900">
              IoT WebSocket Bridge
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Sync Xiaomi Smart Air Purifier 4 Compact (AC-M18-SC) via Home Assistant or MQTT WebSocket.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
            aria-label="Close IoT Bridge modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          <label htmlFor="ws-endpoint" className="text-xs font-medium text-stone-700">
            Broker / Home Assistant WebSocket URL
          </label>
          <input
            id="ws-endpoint"
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="ws://localhost:8123/api/websocket"
            className="w-full px-3 py-2 text-sm font-mono-tabular bg-white border border-stone-300 rounded-lg text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#2F7D5B]/30 focus:border-[#2F7D5B]"
          />

          <div className="p-3 rounded-lg bg-stone-100 border border-stone-200 text-xs text-stone-700">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">Connection State</span>
              <span className="font-mono-tabular font-medium text-stone-900">
                {connectionState === 'connected'
                  ? 'Live IoT Connected'
                  : connectionState === 'connecting'
                  ? 'Connecting...'
                  : connectionState === 'error'
                  ? 'Connection Failed'
                  : 'Physics Simulator'}
              </span>
            </div>
            <p className="mt-1 text-stone-600">{connectionMessage}</p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          {connectionState === 'connected' || connectionState === 'connecting' ? (
            <button
              type="button"
              onClick={() => disconnectIotBridge()}
              className="px-4 py-2 text-xs font-medium text-stone-700 bg-stone-200/80 hover:bg-stone-300/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch to Simulator
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-200/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => connectIotBridge(urlInput)}
            className="px-4 py-2 text-xs font-medium text-white bg-[#2F7D5B] hover:bg-[#26684B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Connect Bridge
          </button>
        </div>
      </div>
    </div>
  );
}
