import { CPCB_BANDS } from '../lib/airwise.ts';
import type { CpcbBandId } from '../lib/airwise.ts';

interface AqiScaleBarProps {
  aqi: number;
  activeBandId: CpcbBandId;
}

const BAND_FILL_HEX: Record<CpcbBandId, string> = {
  good: '#15803D',
  satisfactory: '#65A30D',
  moderate: '#CA8A04',
  poor: '#EA580C',
  'very-poor': '#DC2626',
  severe: '#881337',
};

export function AqiScaleBar({ aqi, activeBandId }: AqiScaleBarProps) {
  const clamped = Math.max(0, Math.min(500, aqi));
  const markerX = Math.max(6, Math.min(494, clamped));

  return (
    <div
      className="mt-5"
      role="img"
      aria-label={`CPCB AQI scale showing ${clamped} out of 500`}
    >
      <svg
        viewBox="0 0 500 24"
        className="w-full h-6 overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="cpcb-bar-clip">
            <rect x="0" y="7" width="500" height="10" rx="5" />
          </clipPath>
        </defs>
        <g clipPath="url(#cpcb-bar-clip)">
          {CPCB_BANDS.map((band) => {
            const x = band.min === 0 ? 0 : band.min - 1;
            const width = band.min === 0 ? 50 : band.max - band.min + 1;
            const isActive = band.id === activeBandId;
            return (
              <rect
                key={band.id}
                x={x}
                y="7"
                width={width}
                height="10"
                fill={BAND_FILL_HEX[band.id]}
                opacity={isActive ? 1 : 0.35}
              />
            );
          })}
        </g>
        <rect
          x={markerX - 4}
          y="2"
          width="8"
          height="20"
          rx="4"
          fill="#141C1A"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
      </svg>

      <div className="mt-1 flex items-center justify-between text-xs font-mono tabular-nums text-[#4A5854]">
        <span>0</span>
        <span>100</span>
        <span>200</span>
        <span>300</span>
        <span>400</span>
        <span>500</span>
      </div>
    </div>
  );
}
