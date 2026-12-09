import { useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { IotBridgeModal } from './components/IotBridgeModal';
import { CameraPreset, useDigitalTwinStore } from './store/useDigitalTwinStore';
import { BedroomCanvas } from './three/BedroomCanvas';

const CAMERA_VIEWS: { id: CameraPreset; label: string }[] = [
  { id: 'isometric', label: 'Isometric' },
  { id: 'purifier', label: 'Purifier' },
  { id: 'top', label: 'Floor Plan' },
  { id: 'window', label: 'Window View' },
];

export default function App() {
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const cameraPreset = useDigitalTwinStore((s) => s.cameraPreset);
  const setCameraPreset = useDigitalTwinStore((s) => s.setCameraPreset);
  const connectionState = useDigitalTwinStore((s) => s.connectionState);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#F3EFEA] text-stone-900">
      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-8 px-6 py-3.5 bg-[#FAF8F5]/92 border-b border-stone-200/80">
        {/* Zone 1: Single-element Brand Wordmark */}
        <span className="text-lg font-display font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0">
          AeroTwin
        </span>

        {/* Zone 2: Concise single-line camera views */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600">
          {CAMERA_VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              onClick={() => setCameraPreset(view.id)}
              className={`py-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b ${
                cameraPreset === view.id
                  ? 'text-stone-900 border-[#2F7D5B]'
                  : 'border-transparent hover:text-stone-900 hover:border-stone-300'
              }`}
            >
              {view.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setBridgeOpen(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {connectionState === 'connected' ? 'IoT Connected' : 'Connect IoT'}
          </button>
        </div>
      </header>

      {/* Full-Viewport 3D Isometric Digital Twin Canvas */}
      <main className="w-full h-full pt-[53px]">
        <BedroomCanvas />
      </main>

      {/* Creator & Advisor Attribution (Top-Left Corner) */}
      <aside
        aria-label="Informasi pembuat dan pembimbing"
        className="hidden sm:block fixed top-[68px] left-6 z-10 max-w-[260px] px-4 py-3 bg-[#FAF8F5]/95 border border-stone-200/90 rounded-lg shadow-xs pointer-events-auto"
      >
        <div className="text-[11px] text-stone-500">Dibuat oleh :</div>
        <div className="mt-0.5 text-xs font-display font-semibold text-stone-900">
          MUH. ANUGRAH NASIR
        </div>
        <div className="mt-2.5 pt-2 border-t border-stone-200/80 text-[11px] text-stone-500">
          Dibimbing oleh :
        </div>
        <ol className="mt-0.5 text-xs text-stone-700 space-y-0.5 list-decimal list-inside">
          <li>Ibu Fatmawati Sabur</li>
          <li>Pak Ucok</li>
        </ol>
      </aside>

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock />

      {/* Live IoT WebSocket Bridge Modal */}
      <IotBridgeModal open={bridgeOpen} onClose={() => setBridgeOpen(false)} />
    </div>
  );
}
