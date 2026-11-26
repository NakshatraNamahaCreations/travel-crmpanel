import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LEAD_CHANNELS, channelMeta } from '../../config/leadChannels.js';

// Stacked bars of leads per week, split by channel.
//
// Hand-drawn SVG rather than a charting dependency: this is one chart with one shape, and the
// smallest library that would draw it is larger than the whole page. It also means the bars
// use exactly the channel colours the cards and the table use, with no palette to keep in
// sync.

const H = 260;
const ML = 38; // room for the y-axis labels
const MT = 18;
const MB = 30;

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  // Measured before paint so the first render is not a 0-width chart that visibly snaps.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () => setW(el.clientWidth);
    read();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', read);
      return () => window.removeEventListener('resize', read);
    }
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Round the axis up to a friendly number so the gridlines read 0 / 25 / 50 rather than
 *  0 / 23.5 / 47. */
function axisMax(max) {
  if (max <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [1, 2, 2.5, 5, 10]) {
    const candidate = step * m;
    if (candidate >= max) return Math.ceil(max / (candidate / 4)) * (candidate / 4);
  }
  return Math.ceil(max / step) * step;
}

export default function WeeklyChannelChart({ buckets = [], onSelectChannel }) {
  const [wrapRef, width] = useWidth();
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const clear = () => setHover(null);
    window.addEventListener('scroll', clear, { passive: true });
    return () => window.removeEventListener('scroll', clear);
  }, []);

  const w = Math.max(width, 280);
  const plotW = w - ML - 8;
  const plotH = H - MT - MB;
  const n = buckets.length || 1;
  const step = plotW / n;
  const barW = Math.min(step * 0.58, 96);
  const max = axisMax(Math.max(1, ...buckets.map((b) => b.total || 0)));

  // Only channels that actually appear, so an empty channel does not claim a legend slot.
  const present = LEAD_CHANNELS.filter((c) => buckets.some((b) => (b.byChannel?.[c.key] || 0) > 0));

  const gridlines = [0, 1, 2, 3, 4].map((i) => {
    const value = (max / 4) * i;
    return { value, y: MT + plotH - (value / max) * plotH };
  });

  return (
    <div ref={wrapRef} className="relative min-w-0">
      {present.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] text-slate-600">
          {present.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => onSelectChannel?.(c.key)}
              className="inline-flex items-center gap-1.5 rounded hover:text-slate-900"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: c.color }} />
              {c.label}
            </button>
          ))}
        </div>
      )}

      {!buckets.length ? (
        <div className="flex h-[200px] items-center justify-center text-[13px] text-slate-400">
          No leads in this period yet.
        </div>
      ) : (
        <svg width={w} height={H} className="block" role="img" aria-label="Leads per week by source">
          {gridlines.map((g, i) => (
            <g key={g.value}>
              <line x1={ML} x2={w - 8} y1={g.y} y2={g.y} stroke={i === 0 ? '#cbd5e1' : '#f1f5f9'} />
              <text x={ML - 6} y={g.y + 4} textAnchor="end" fontSize="10.5" fill="#94a3b8">
                {Math.round(g.value)}
              </text>
            </g>
          ))}

          {buckets.map((b, bi) => {
            const x = ML + bi * step + (step - barW) / 2;
            const segments = LEAD_CHANNELS
              .map((c) => ({ key: c.key, color: c.color, n: b.byChannel?.[c.key] || 0 }))
              .filter((s) => s.n > 0);

            let cursor = MT + plotH;
            const shapes = segments.map((s, si) => {
              const h = (s.n / max) * plotH;
              const y = cursor - h;
              const drawn = Math.max(h - (si ? 1.5 : 0), 0.5);
              cursor = y;
              const isTop = si === segments.length - 1;
              const r = 4;
              return isTop ? (
                <path
                  key={s.key}
                  d={`M${x},${y + drawn}V${y + r}Q${x},${y} ${x + r},${y}H${x + barW - r}Q${x + barW},${y} ${x + barW},${y + r}V${y + drawn}Z`}
                  fill={s.color}
                />
              ) : (
                <rect key={s.key} x={x} y={y} width={barW} height={drawn} fill={s.color} />
              );
            });

            return (
              <g key={b.label}>
                {shapes}
                {b.total > 0 && (
                  <text x={x + barW / 2} y={cursor - 6} textAnchor="middle" fontSize="12" fontWeight="600" fill="#0f172a">
                    {b.total}
                  </text>
                )}
                <text x={x + barW / 2} y={H - 10} textAnchor="middle" fontSize="10.5" fill="#94a3b8">
                  {b.label}
                </text>
                {/* One invisible hit area per bucket, so hovering anywhere in the column works
                    rather than only on the painted segments. */}
                <rect
                  x={ML + bi * step}
                  y={MT}
                  width={step}
                  height={plotH}
                  fill="transparent"
                  onMouseMove={(e) => setHover({ bucket: b, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setHover(null)}
                />
              </g>
            );
          })}
        </svg>
      )}

      {hover && (
        <div
          className="pointer-events-none fixed z-50 min-w-[180px] rounded-lg bg-slate-900 px-3 py-2.5 text-[12px] text-white shadow-xl"
          style={{
            left: Math.min(hover.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 200),
            top: Math.min(hover.y + 14, (typeof window !== 'undefined' ? window.innerHeight : 800) - 180),
          }}
        >
          <div className="mb-1.5 font-semibold">
            {hover.bucket.label} &middot; {hover.bucket.total} lead{hover.bucket.total === 1 ? '' : 's'}
          </div>
          {LEAD_CHANNELS.filter((c) => (hover.bucket.byChannel?.[c.key] || 0) > 0).map((c) => (
            <div key={c.key} className="flex items-center justify-between gap-4 text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm" style={{ background: c.color }} />
                {channelMeta(c.key).label}
              </span>
              <b className="text-white">{hover.bucket.byChannel[c.key]}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
