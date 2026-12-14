import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';

/* Validated pairs (dataviz validate_palette.js): light vs #fff, dark vs #0b1a2c. */
const IN_OUT = {
  light: { in: '#1F9E9A', out: '#B8323F', single: '#A97A1F', grid: '#E2E8F0', axis: '#64748B' },
  dark: { in: '#2BA8A3', out: '#CF5866', single: '#D4A63F', grid: '#1E2E44', axis: '#94A3B8' },
};

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/** Bar with 4px rounded data-end, square at the baseline. */
function barPath(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  return (steps.find((s) => n <= s) ?? 10) * exp;
}

interface Tip {
  x: number;
  lines: Array<{ label: string; value: string; color?: string }>;
  title: string;
}

const Tooltip: React.FC<{ tip: Tip | null; width: number }> = ({ tip, width }) => {
  if (!tip) return null;
  const left = Math.min(Math.max(tip.x, 90), width - 90);
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-lapis-700 dark:bg-lapis-900"
      style={{ left }}
      role="status"
    >
      <p className="mb-1 font-semibold text-slate-900 dark:text-white">{tip.title}</p>
      {tip.lines.map((l) => (
        <p key={l.label} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          {l.color && <span className="inline-block h-2 w-2 rounded-sm" style={{ background: l.color }} />}
          <span>{l.label}</span>
          <span className="ml-auto pl-3 font-semibold tabular-nums text-slate-900 dark:text-white">{l.value}</span>
        </p>
      ))}
    </div>
  );
};

export interface FlowPoint {
  label: string;
  inflow: number;
  outflow: number;
}

/** Paired in/out bars per period. Two series → legend + per-mark tooltip; a table view is one click away. */
export const InOutBars: React.FC<{
  data: FlowPoint[];
  format: (n: number) => string;
  axisFormat: (n: number) => string;
  labels: { inflow: string; outflow: string; table: string; chart: string; period: string };
  height?: number;
}> = ({ data, format, axisFormat, labels, height = 220 }) => {
  const { theme } = useTheme();
  const c = IN_OUT[theme];
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  const padL = 56;
  const padB = 24;
  const padT = 8;
  const plotW = width - padL - 4;
  const plotH = height - padB - padT;
  const max = niceMax(Math.max(1, ...data.map((d) => Math.max(d.inflow, d.outflow))));
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.max(3, Math.min(16, (slot - 8) / 2));
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const labelEvery = data.length > 10 ? 2 : 1;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c.in }} /> {labels.inflow}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c.out }} /> {labels.outflow}
        </span>
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="ml-auto rounded-md px-2 py-1 font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-lapis-800 dark:hover:text-white"
        >
          {asTable ? labels.chart : labels.table}
        </button>
      </div>

      {asTable ? (
        <div className="max-h-[240px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-500">
              <tr>
                <th className="py-1.5 font-semibold">{labels.period}</th>
                <th className="py-1.5 text-right font-semibold">{labels.inflow}</th>
                <th className="py-1.5 text-right font-semibold">{labels.outflow}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-lapis-800">
              {data.map((d) => (
                <tr key={d.label}>
                  <td className="py-1.5">{d.label}</td>
                  <td className="py-1.5 text-right tabular-nums">{format(d.inflow)}</td>
                  <td className="py-1.5 text-right tabular-nums">{format(d.outflow)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={ref} className="relative w-full min-w-0 overflow-hidden" onMouseLeave={() => setHover(null)}>
          <svg className="block" width={width} height={height} role="img" aria-label={`${labels.inflow} / ${labels.outflow}`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={padL} x2={width - 4} y1={y(t)} y2={y(t)} stroke={c.grid} strokeWidth={1} />
                <text x={padL - 8} y={y(t) + 3} textAnchor="end" fontSize="10" fill={c.axis}>
                  {axisFormat(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = padL + slot * i + slot / 2;
              const dim = hover !== null && hover !== i ? 0.45 : 1;
              return (
                <g key={d.label} opacity={dim}>
                  <path d={barPath(cx - barW - 1, y(d.inflow), barW, padT + plotH - y(d.inflow))} fill={c.in} />
                  <path d={barPath(cx + 1, y(d.outflow), barW, padT + plotH - y(d.outflow))} fill={c.out} />
                  {i % labelEvery === 0 && (
                    <text x={cx} y={height - 6} textAnchor="middle" fontSize="10" fill={c.axis}>
                      {d.label}
                    </text>
                  )}
                  <rect
                    x={padL + slot * i}
                    y={padT}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    tabIndex={0}
                    aria-label={`${d.label}: ${labels.inflow} ${format(d.inflow)}, ${labels.outflow} ${format(d.outflow)}`}
                  />
                </g>
              );
            })}
          </svg>
          {hover !== null && data[hover] && (
            <Tooltip
              width={width}
              tip={{
                x: padL + slot * hover + slot / 2,
                title: data[hover].label,
                lines: [
                  { label: labels.inflow, value: format(data[hover].inflow), color: c.in },
                  { label: labels.outflow, value: format(data[hover].outflow), color: c.out },
                ],
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};

/** Single-series bars (one series → no legend). The latest bar carries the only direct label. */
export const TrendBars: React.FC<{
  data: Array<{ label: string; value: number }>;
  format: (n: number) => string;
  seriesLabel: string;
  height?: number;
}> = ({ data, format, seriesLabel, height = 160 }) => {
  const { theme } = useTheme();
  const c = IN_OUT[theme];
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const padB = 22;
  const padT = 22;
  const plotH = height - padB - padT;
  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = width / Math.max(1, data.length);
  const barW = Math.min(44, slot * 0.56);

  return (
    <div ref={ref} className="relative w-full min-w-0 overflow-hidden" onMouseLeave={() => setHover(null)}>
      <svg className="block" width={width} height={height} role="img" aria-label={seriesLabel}>
        <line x1={0} x2={width} y1={padT + plotH} y2={padT + plotH} stroke={c.grid} />
        {data.map((d, i) => {
          const h = (d.value / max) * plotH;
          const x = slot * i + (slot - barW) / 2;
          const last = i === data.length - 1;
          return (
            <g key={d.label} opacity={hover !== null && hover !== i ? 0.45 : 1}>
              <path d={barPath(x, padT + plotH - h, barW, h)} fill={c.single} opacity={last ? 1 : 0.55} />
              {last && (
                <text x={x + barW / 2} y={padT + plotH - h - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">
                  {format(d.value)}
                </text>
              )}
              <text x={x + barW / 2} y={height - 6} textAnchor="middle" fontSize="10" fill={c.axis}>
                {d.label}
              </text>
              <rect
                x={slot * i}
                y={0}
                width={slot}
                height={height}
                fill="transparent"
                tabIndex={0}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                aria-label={`${d.label}: ${format(d.value)}`}
              />
            </g>
          );
        })}
      </svg>
      {hover !== null && data[hover] && (
        <Tooltip
          width={width}
          tip={{ x: slot * hover + slot / 2, title: data[hover].label, lines: [{ label: seriesLabel, value: format(data[hover].value) }] }}
        />
      )}
    </div>
  );
};
