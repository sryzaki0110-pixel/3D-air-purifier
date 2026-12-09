import { getAirQualityStatus } from '../simulation/airPhysics';
import { HistoryPoint, HistoryRange } from '../store/useDigitalTwinStore';

interface AirQualityChartProps {
  points: HistoryPoint[];
  range: HistoryRange;
  onRangeChange: (range: HistoryRange) => void;
}

export function AirQualityChart({ points, range, onRangeChange }: AirQualityChartProps) {
  const width = 480;
  const height = 112;
  const padL = 28;
  const padR = 10;
  const padT = 10;
  const padB = 22;

  const maxVal = Math.max(80, ...points.map((p) => p.pm25)) * 1.12;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const coords = points.map((pt, idx) => {
    const x = padL + (points.length > 1 ? (idx / (points.length - 1)) * plotW : plotW / 2);
    const y = padT + plotH - (pt.pm25 / maxVal) * plotH;
    return { x, y, pt };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const latest = points[points.length - 1];
  const status = getAirQualityStatus(latest?.pm25 ?? 20);
  const y35 = padT + plotH - (35 / maxVal) * plotH;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-stone-600">
          <span className="font-medium text-stone-900">PM2.5 Trend</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            Peak {Math.max(...points.map((p) => p.pm25))} µg/m³
          </span>
        </div>
        <div className="flex items-center gap-1 p-0.5 bg-stone-200/70 rounded-md">
          {(['1h', '24h', '7d'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onRangeChange(r)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                range === r
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {r === '1h' ? '1 Hour' : r === '24h' ? '24 Hours' : '7 Days'}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full bg-stone-100/80 border border-stone-200/80 rounded-lg p-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[108px] overflow-visible"
          role="img"
          aria-label="Historical PM2.5 trend chart"
        >
          {/* 35 µg/m³ WHO / Xiaomi Clean Threshold Line */}
          {y35 >= padT && y35 <= padT + plotH && (
            <g>
              <line
                x1={padL}
                y1={y35}
                x2={width - padR}
                y2={y35}
                stroke="#22C55E"
                strokeOpacity="0.45"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padL - 4}
                y={y35 + 3}
                textAnchor="end"
                className="fill-stone-400 text-[9px] font-mono-tabular"
              >
                35
              </text>
            </g>
          )}

          {/* Baseline */}
          <line
            x1={padL}
            y1={padT + plotH}
            x2={width - padR}
            y2={padT + plotH}
            stroke="#D6D3CE"
            strokeWidth="1"
          />

          <text
            x={padL - 4}
            y={padT + 6}
            textAnchor="end"
            className="fill-stone-400 text-[9px] font-mono-tabular"
          >
            {Math.round(maxVal)}
          </text>
          <text
            x={padL - 4}
            y={padT + plotH}
            textAnchor="end"
            className="fill-stone-400 text-[9px] font-mono-tabular"
          >
            0
          </text>

          {areaPath && <path d={areaPath} fill={status.hex} fillOpacity="0.12" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={status.hex}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {coords.map((c, idx) => {
            const showLabel =
              idx === 0 ||
              idx === coords.length - 1 ||
              idx === Math.floor(coords.length / 2);
            return (
              <g key={`${c.pt.label}-${idx}`}>
                {idx === coords.length - 1 && (
                  <circle cx={c.x} cy={c.y} r="3.5" fill={status.hex} stroke="#FFFFFF" strokeWidth="1.5" />
                )}
                {showLabel && (
                  <text
                    x={c.x}
                    y={height - 4}
                    textAnchor={idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'}
                    className="fill-stone-500 text-[9px] font-mono-tabular"
                  >
                    {c.pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
