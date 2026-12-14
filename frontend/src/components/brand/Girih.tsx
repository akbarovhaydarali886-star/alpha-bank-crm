import React, { useId } from 'react';

/**
 * Eight-point girih star lattice (the tilework of Registan) drawn as a repeating SVG pattern.
 * It is the brand's single decorative device: used on lapis surfaces only (sidebar, auth panel, hero balance).
 */
export const Girih: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 48 }) => {
  const id = useId().replace(/:/g, '');
  const c = size / 2;
  const half = size * (10 / 48);
  const reach = half * Math.SQRT2;
  return (
    <svg className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden="true">
      <defs>
        <pattern id={`girih-${id}`} width={size} height={size} patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <rect x={c - half} y={c - half} width={half * 2} height={half * 2} />
            <rect x={c - half} y={c - half} width={half * 2} height={half * 2} transform={`rotate(45 ${c} ${c})`} />
            <path
              d={`M0 ${c}H${c - reach} M${c + reach} ${c}H${size} M${c} 0V${c - reach} M${c} ${c + reach}V${size}`}
            />
            <path
              d={`M0 ${size * 0.125}L${size * 0.125} 0 M${size * 0.875} 0L${size} ${size * 0.125} M0 ${size * 0.875}L${size * 0.125} ${size} M${size * 0.875} ${size}L${size} ${size * 0.875}`}
            />
            <circle cx={c} cy={c} r={size * 0.06} />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#girih-${id})`} />
    </svg>
  );
};
