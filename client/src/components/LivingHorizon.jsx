import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cx, money } from '../lib/format.js';

const WIDTH = 800;
const HEIGHT = 136;
const SAMPLES = 42;

function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Playful layered candy-colored contour hills with crisp #14102B ink outlines. */
function buildContours(state, pointer) {
  const { x: px, y: py, strength } = pointer;

  const palette =
    state === 'over'
      ? ['#FFE4DF', '#FFC2B8', '#FF9EC4', '#FF8773']
      : state === 'near'
        ? ['#EDE2FF', '#D9C4FF', '#FFD23F', '#FF9EC4']
        : state === 'neutral'
          ? ['#F3ECE0', '#E4F7F3', '#C8F4EA']
          : ['#DFF9F4', '#8BE0FF', '#4CE0C6', '#FFD23F'];

  const config =
    state === 'over'
      ? { count: 4, freq: 1.45, amp: 14, baseTop: 34, baseSpan: 72, faultX: 0.64 }
      : state === 'near'
        ? { count: 4, freq: 1.35, amp: 14, baseTop: 30, baseSpan: 76, faultX: null }
        : state === 'neutral'
          ? { count: 3, freq: 0.85, amp: 6, baseTop: 48, baseSpan: 58, faultX: null }
          : { count: 4, freq: 1.0, amp: 12, baseTop: 34, baseSpan: 72, faultX: null };

  const layers = [];
  let datum = null;
  let faultLine = null;

  for (let i = 0; i < config.count; i += 1) {
    const t = config.count === 1 ? 1 : i / (config.count - 1);
    const baseY = config.baseTop + t * config.baseSpan;
    const depthAmp = config.amp * (0.55 + t * 0.55);
    const phase = i * 0.95 + (state === 'near' ? 0.4 : 0);

    const pointY = (u, extraStep = 0) => {
      const ridge =
        Math.sin(u * Math.PI * 2 * config.freq + phase) * depthAmp +
        Math.cos(u * Math.PI * 2.8 * config.freq - phase * 0.6) * (depthAmp * 0.3);

      let bend = 0;
      if (strength > 0.001) {
        const dx = u - px;
        const influence = Math.exp(-(dx * dx) / 0.05) * strength * (0.35 + t * 0.65);
        const targetY = 18 + py * (HEIGHT - 36);
        bend = (targetY - (baseY + ridge)) * 0.32 * influence;
      }

      return Math.max(12, Math.min(HEIGHT - 10, baseY + ridge + bend + extraStep));
    };

    const isFront = i === config.count - 1;
    const fill = palette[i % palette.length];

    if (config.faultX !== null && isFront) {
      const gap = 0.015;
      const leftEnd = config.faultX - gap;
      const rightStart = config.faultX + gap;
      const leftPts = [];
      const rightPts = [];
      const stepDrop = 16;

      for (let s = 0; s <= SAMPLES; s += 1) {
        const u = s / SAMPLES;
        if (u <= leftEnd) leftPts.push(`${(u * WIDTH).toFixed(1)},${pointY(u, 0).toFixed(1)}`);
        else if (u >= rightStart) rightPts.push(`${(u * WIDTH).toFixed(1)},${pointY(u, stepDrop).toFixed(1)}`);
      }
      const yL = pointY(leftEnd, 0);
      const yR = pointY(rightStart, stepDrop);
      leftPts.push(`${(leftEnd * WIDTH).toFixed(1)},${yL.toFixed(1)}`);
      rightPts.unshift(`${(rightStart * WIDTH).toFixed(1)},${yR.toFixed(1)}`);

      faultLine = { x: config.faultX * WIDTH, y1: Math.max(12, yL - 18), y2: Math.min(HEIGHT - 6, yR + 12) };

      layers.push({
        key: `l-${i}`,
        area: `M 0,${HEIGHT} L ${leftPts.join(' L ')} L ${(leftEnd * WIDTH).toFixed(1)},${HEIGHT} Z`,
        strokePath: `M ${leftPts.join(' L ')}`,
        fill: '#FFD23F',
        stroke: '#14102B',
      });
      layers.push({
        key: `r-${i}`,
        area: `M ${(rightStart * WIDTH).toFixed(1)},${HEIGHT} L ${rightPts.join(' L ')} L ${WIDTH},${HEIGHT} Z`,
        strokePath: `M ${rightPts.join(' L ')}`,
        fill: '#FF8773',
        stroke: '#14102B',
      });
    } else {
      const pts = [];
      for (let s = 0; s <= SAMPLES; s += 1) {
        const u = s / SAMPLES;
        pts.push(`${(u * WIDTH).toFixed(1)},${pointY(u, 0).toFixed(1)}`);
      }
      if (isFront && state !== 'neutral') {
        const du = state === 'near' ? 0.72 : 0.34;
        datum = { x: du * WIDTH, y: pointY(du, 0) };
      }
      layers.push({
        key: `c-${i}`,
        area: `M 0,${HEIGHT} L ${pts.join(' L ')} L ${WIDTH},${HEIGHT} Z`,
        strokePath: `M ${pts.join(' L ')}`,
        fill,
        stroke: '#14102B',
      });
    }
  }

  return { layers, datum, faultLine };
}

/**
 * Playful Soft Neo-Brutalist Living Horizon card.
 * Keeps pointer-reactive contours and the live "What if I spend $20 more?" preview slider.
 */
export function LivingHorizon({
  state = 'calm',
  statusLabel = 'On track',
  interactive = false,
  previewExtra = 0,
  maxPreview = 60,
  onPreviewChange,
  onPointerActivity,
  compact = false,
  className,
}) {
  const reduced = useReducedMotion();
  const bandRef = useRef(null);
  const trackRef = useRef(null);

  const [inView, setInView] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [pointer, setPointer] = useState({ x: 0.5, y: 0.5, strength: 0 });

  const targetRef = useRef({ x: 0.5, y: 0.5, strength: 0 });
  const currentRef = useRef({ x: 0.5, y: 0.5, strength: 0 });
  const rafRef = useRef(0);

  useEffect(() => {
    const el = bandRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const startLoop = useCallback(() => {
    if (reduced || !inView || rafRef.current) return;
    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
      const ease = 0.16;
      cur.x += (tgt.x - cur.x) * ease;
      cur.y += (tgt.y - cur.y) * ease;
      cur.strength += (tgt.strength - cur.strength) * ease;

      const settled =
        Math.abs(tgt.x - cur.x) < 0.0015 &&
        Math.abs(tgt.y - cur.y) < 0.0015 &&
        Math.abs(tgt.strength - cur.strength) < 0.002;

      if (settled) {
        cur.x = tgt.x;
        cur.y = tgt.y;
        cur.strength = tgt.strength;
        setPointer({ ...cur });
        rafRef.current = 0;
        return;
      }

      setPointer({ ...cur });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [inView, reduced]);

  useEffect(() => {
    if (!inView && rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [inView]);

  useEffect(() => {
    if (!interactive || !onPreviewChange || previewExtra <= 0) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setDragging(false);
        onPreviewChange(0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [interactive, onPreviewChange, previewExtra]);

  const handleBandMove = (e) => {
    if (reduced || !inView) return;
    const rect = bandRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    targetRef.current = { x: nx, y: ny, strength: 1 };
    onPointerActivity?.(true);
    startLoop();
  };

  const handleBandLeave = () => {
    targetRef.current = { ...targetRef.current, strength: 0 };
    onPointerActivity?.(false);
    if (!reduced && inView) startLoop();
  };

  const amountFromClientX = useCallback(
    (clientX) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return 0;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Math.round(ratio * maxPreview);
    },
    [maxPreview],
  );

  const onHandlePointerDown = (e) => {
    if (!interactive || !onPreviewChange) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    onPreviewChange(amountFromClientX(e.clientX));
  };

  const onHandlePointerMove = (e) => {
    if (!dragging || !onPreviewChange) return;
    e.preventDefault();
    const next = amountFromClientX(e.clientX);
    onPreviewChange(next);
    if (!reduced && inView) {
      const rect = trackRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        targetRef.current = { x: nx, y: 0.72, strength: next > 0 ? 0.85 : 0 };
        startLoop();
      }
    }
  };

  const releaseDrag = () => {
    if (!dragging) return;
    setDragging(false);
    onPreviewChange?.(0);
    targetRef.current = { ...targetRef.current, strength: 0 };
    if (!reduced && inView) startLoop();
  };

  const onSliderKeyDown = (e) => {
    if (!interactive || !onPreviewChange) return;
    const step = e.shiftKey ? 20 : e.altKey ? 1 : 5;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onPreviewChange(Math.min(maxPreview, previewExtra + step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onPreviewChange(Math.max(0, previewExtra - step));
    } else if (e.key === 'Home' || e.key === 'Escape') {
      e.preventDefault();
      onPreviewChange(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onPreviewChange(maxPreview);
    }
  };

  const { layers, datum, faultLine } = useMemo(
    () => buildContours(state, reduced ? { x: 0.5, y: 0.5, strength: 0 } : pointer),
    [state, pointer, reduced],
  );

  const pct = maxPreview > 0 ? Math.max(0, Math.min(100, (previewExtra / maxPreview) * 100)) : 0;
  const isPreview = previewExtra > 0;

  const badgeFill =
    state === 'over'
      ? 'bg-[#FF8773]'
      : state === 'near'
        ? 'bg-[#FFD23F]'
        : state === 'neutral'
          ? 'bg-[#C4A5FF]'
          : 'bg-[#4CE0C6]';

  return (
    <div
      ref={bandRef}
      onPointerMove={handleBandMove}
      onPointerLeave={handleBandLeave}
      style={{ touchAction: 'pan-y' }}
      className={cx('neo-card relative overflow-hidden select-none', className)}
    >
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 sm:px-4">
        <span className={cx('neo-pill text-[#14102B]', badgeFill)}>
          <span aria-hidden="true" className="size-2 rounded-full border border-[#14102B] bg-white" />
          <span className="font-display">{statusLabel}</span>
        </span>

        {isPreview ? (
          <span
            role="status"
            aria-live="polite"
            className="money neo-pill shrink-0 whitespace-nowrap bg-[#FF8773] text-[#14102B]"
          >
            Preview +{money(previewExtra, { cents: false })} · not saved
          </span>
        ) : (
          <span className="font-display text-xs font-bold text-[var(--muted)]">
            {state === 'over'
              ? 'Over limit'
              : state === 'near'
                ? 'Near limit'
                : state === 'neutral'
                  ? 'Set budget'
                  : 'Smooth sailing'}
          </span>
        )}
      </div>

      {/* Playful layered contour hills */}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className={cx(
          'mt-1 block w-full',
          compact ? 'h-[80px] sm:h-[96px]' : 'h-[88px] sm:h-[108px] lg:h-[120px]',
        )}
      >
        {layers.map((l) => (
          <g key={l.key}>
            <path d={l.area} fill={l.fill} />
            <path
              d={l.strokePath}
              fill="none"
              stroke={l.stroke}
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        ))}

        {faultLine && (
          <g>
            <line
              x1={faultLine.x}
              y1={faultLine.y1}
              x2={faultLine.x}
              y2={faultLine.y2}
              stroke="#14102B"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={faultLine.x} cy={faultLine.y1} r="5.5" fill="#FF8773" stroke="#14102B" strokeWidth="2.4" />
          </g>
        )}

        {datum && (
          <circle
            cx={datum.x}
            cy={datum.y}
            r="5.5"
            fill="#FF9EC4"
            stroke="#14102B"
            strokeWidth="2.4"
          />
        )}
      </svg>

      {/* Chunky tactile what-if drag slider */}
      {interactive && (
        <div className="border-t-[2.5px] border-[var(--border-ink)] bg-[var(--surface)] px-3.5 py-2 sm:px-4">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--ink-2)]">
            <span className="truncate font-display">
              {isPreview
                ? `What if I spend ${money(previewExtra)} more? Release or Esc.`
                : 'Drag: What if I spend $20 more?'}
            </span>
            <span className="money shrink-0 rounded-full border-2 border-[#14102B] bg-[#FFF0D4] px-2 py-0.5 text-[11px] font-bold text-[#14102B]">
              {isPreview ? `+${money(previewExtra)}` : `$0 – $${maxPreview}`}
            </span>
          </div>

          <div
            ref={trackRef}
            className="relative mx-4 flex h-11 items-center"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget || e.target.dataset?.rail) onHandlePointerDown(e);
            }}
            onPointerMove={onHandlePointerMove}
            onPointerUp={releaseDrag}
            onPointerCancel={releaseDrag}
          >
            <div data-rail="1" className="h-3 w-full rounded-full border-2 border-[#14102B] bg-[#FFF8EC]" />
            <div
              data-rail="1"
              className="pointer-events-none absolute left-0 h-3 rounded-full border-2 border-[#14102B] bg-[#FF8773]"
              style={{ width: `${Math.max(pct, 0)}%`, opacity: pct > 0 ? 1 : 0 }}
            />

            <button
              type="button"
              role="slider"
              aria-label="Preview spending more today"
              aria-valuemin={0}
              aria-valuemax={maxPreview}
              aria-valuenow={previewExtra}
              aria-valuetext={
                isPreview
                  ? `Previewing plus ${money(previewExtra)}, not saved`
                  : 'Real value, no extra spending previewed'
              }
              style={{
                left: `calc(${pct}% - 22px)`,
                touchAction: 'none',
              }}
              onPointerDown={onHandlePointerDown}
              onPointerMove={onHandlePointerMove}
              onPointerUp={releaseDrag}
              onPointerCancel={releaseDrag}
              onKeyDown={onSliderKeyDown}
              onBlur={() => {
                if (previewExtra > 0 && !dragging) onPreviewChange?.(0);
              }}
              className="group absolute top-0 grid size-11 cursor-grab place-items-center active:cursor-grabbing"
            >
              <span
                className={cx(
                  'grid h-7 w-9 place-items-center rounded-full border-[2.5px] border-[#14102B] shadow-[2px_2px_0_#14102B] transition-transform duration-100',
                  isPreview ? 'scale-105 bg-[#FF8773]' : 'bg-[#FFD23F] group-hover:scale-105',
                )}
              >
                <span className="flex gap-[3px]" aria-hidden="true">
                  <span className="h-2.5 w-[2px] rounded-full bg-[#14102B]" />
                  <span className="h-2.5 w-[2px] rounded-full bg-[#14102B]" />
                </span>
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
