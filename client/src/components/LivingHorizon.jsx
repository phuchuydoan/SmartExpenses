import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cx, money } from '../lib/format.js';

const WIDTH = 800;
const HEIGHT = 148;
const SAMPLES = 44;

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

/** Generate smooth SVG contour paths for the Living Horizon. */
function buildContours(state, pointer) {
  const { x: px, y: py, strength } = pointer;

  const config =
    state === 'over'
      ? { count: 11, freq: 1.55, amp: 14, baseTop: 26, baseSpan: 98, faultX: 0.63 }
      : state === 'near'
        ? { count: 12, freq: 1.45, amp: 15, baseTop: 24, baseSpan: 100, faultX: null }
        : state === 'neutral'
          ? { count: 5, freq: 0.8, amp: 5, baseTop: 48, baseSpan: 68, faultX: null }
          : { count: 7, freq: 1.0, amp: 11, baseTop: 34, baseSpan: 88, faultX: null };

  const lines = [];
  let datum = null;
  let faultLine = null;

  for (let i = 0; i < config.count; i += 1) {
    const t = config.count === 1 ? 1 : i / (config.count - 1); // 0 = far ridge, 1 = front ridge
    const baseY = config.baseTop + t * config.baseSpan;
    const depthAmp = config.amp * (0.48 + t * 0.68);
    const phase = i * 0.62 + (state === 'near' ? 0.35 : 0);

    const pointY = (u, extraStep = 0) => {
      const ridge =
        Math.sin(u * Math.PI * 2 * config.freq + phase) * depthAmp +
        Math.cos(u * Math.PI * 3.1 * config.freq - phase * 0.7) * (depthAmp * 0.34);

      // Smooth pointer attraction (gentle Gaussian lens, stronger on closer ridges)
      let bend = 0;
      if (strength > 0.001) {
        const dx = u - px;
        const influence = Math.exp(-(dx * dx) / 0.045) * strength * (0.35 + t * 0.65);
        const targetY = 18 + py * (HEIGHT - 36);
        bend = (targetY - (baseY + ridge)) * 0.34 * influence;
      }

      return Math.max(8, Math.min(HEIGHT - 8, baseY + ridge + bend + extraStep));
    };

    const isFront = i === config.count - 1;
    const isNearFront = i >= config.count - 2;

    if (config.faultX !== null) {
      // Single crisp coral fault break on the landscape
      const gap = 0.014;
      const leftEnd = config.faultX - gap;
      const rightStart = config.faultX + gap;
      const leftPts = [];
      const rightPts = [];
      const stepDrop = isFront ? 15 : 8 + t * 6;

      for (let s = 0; s <= SAMPLES; s += 1) {
        const u = s / SAMPLES;
        if (u <= leftEnd) {
          leftPts.push(`${(u * WIDTH).toFixed(1)},${pointY(u, 0).toFixed(1)}`);
        } else if (u >= rightStart) {
          rightPts.push(`${(u * WIDTH).toFixed(1)},${pointY(u, stepDrop).toFixed(1)}`);
        }
      }
      // Exact break endpoints so the vertical fault aligns cleanly
      const yLeftBreak = pointY(leftEnd, 0);
      const yRightBreak = pointY(rightStart, stepDrop);
      leftPts.push(`${(leftEnd * WIDTH).toFixed(1)},${yLeftBreak.toFixed(1)}`);
      rightPts.unshift(`${(rightStart * WIDTH).toFixed(1)},${yRightBreak.toFixed(1)}`);

      if (isFront) {
        faultLine = {
          x: config.faultX * WIDTH,
          y1: Math.max(10, yLeftBreak - 18),
          y2: Math.min(HEIGHT - 8, yRightBreak + 14),
        };
      }

      lines.push({
        key: `l-${i}`,
        d: `M ${leftPts.join(' L ')}`,
        stroke: isFront ? 'var(--contour-strong)' : 'var(--contour)',
        opacity: isFront ? 0.92 : 0.2 + t * 0.56,
        width: isFront ? 1.4 : isNearFront ? 1.15 : 0.95,
      });
      lines.push({
        key: `r-${i}`,
        d: `M ${rightPts.join(' L ')}`,
        stroke: isFront ? 'var(--coral)' : 'var(--contour)',
        opacity: isFront ? 1 : 0.16 + t * 0.42,
        width: isFront ? 1.65 : 0.95,
        dashed: !isFront && i === config.count - 2,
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
      lines.push({
        key: `c-${i}`,
        d: `M ${pts.join(' L ')}`,
        stroke: isFront ? 'var(--contour-strong)' : 'var(--contour)',
        opacity: isFront ? 0.94 : 0.18 + t * 0.58,
        width: isFront ? 1.4 : isNearFront ? 1.15 : 0.95,
      });
    }
  }

  return { lines, datum, faultLine };
}

/**
 * Slim horizon instrument band (<= 30% of first phone screen).
 * Renders layered topographic contour lines that bend gently toward the pointer
 * and an optional "What if I spend $X more?" drag handle that previews live
 * without saving and resets on release or Escape.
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

  // Pause animation whenever off-screen
  useEffect(() => {
    const el = bandRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 },
    );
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

  // Escape resets any active preview immediately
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

  // Dragging what-if handle along the horizontal track
  const amountFromClientX = useCallback(
    (clientX) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return 0;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const raw = ratio * maxPreview;
      return Math.round(raw);
    },
    [maxPreview],
  );

  const onHandlePointerDown = (e) => {
    if (!interactive || !onPreviewChange) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    const next = amountFromClientX(e.clientX);
    // If user starts dragging right at 0, nudge to at least $1 once moved; allow immediate $0 -> move
    onPreviewChange(next);
  };

  const onHandlePointerMove = (e) => {
    if (!dragging || !onPreviewChange) return;
    e.preventDefault();
    const next = amountFromClientX(e.clientX);
    onPreviewChange(next);
    // Gently pull the horizon toward the drag handle as well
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

  const { lines, datum, faultLine } = useMemo(
    () => buildContours(state, reduced ? { x: 0.5, y: 0.5, strength: 0 } : pointer),
    [state, pointer, reduced],
  );

  const pct = maxPreview > 0 ? Math.max(0, Math.min(100, (previewExtra / maxPreview) * 100)) : 0;
  const isPreview = previewExtra > 0;

  return (
    <div
      ref={bandRef}
      onPointerMove={handleBandMove}
      onPointerLeave={handleBandLeave}
      style={{ touchAction: 'pan-y' }}
      className={cx(
        'relative overflow-hidden border-y border-[var(--line)] bg-[var(--surface)] select-none',
        className,
      )}
    >
      {/* Top status hairline bar inside the band */}
      <div className="flex items-center justify-between gap-2 px-3 pt-2.5 sm:px-4">
        <span className="inline-flex items-center gap-2 text-xs font-medium tracking-wide">
          <span
            aria-hidden="true"
            className={cx(
              'size-1.5 rounded-full',
              state === 'over'
                ? 'bg-[var(--coral)]'
                : state === 'near'
                  ? 'bg-[var(--contour-strong)]'
                  : 'bg-[var(--teal)]',
            )}
          />
          <span className={state === 'over' ? 'text-[var(--coral-text)]' : 'text-[var(--ink-2)]'}>
            {statusLabel}
          </span>
        </span>

        {isPreview ? (
          <span
            role="status"
            aria-live="polite"
            className="money shrink-0 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold bg-[var(--coral)] text-[var(--coral-ink)]"
          >
            Preview +{money(previewExtra, { cents: false })} · not saved
          </span>
        ) : (
          <span className="text-[11px] text-[var(--muted)]">
            {state === 'over'
              ? 'Threshold crossed'
              : state === 'near'
                ? 'Approaching daily limit'
                : state === 'neutral'
                  ? 'Awaiting budget'
                  : 'Horizon steady'}
          </span>
        )}
      </div>

      {/* Layered contour SVG landscape */}
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className={cx(
          'block w-full',
          compact ? 'h-[88px] sm:h-[104px]' : 'h-[96px] sm:h-[118px] lg:h-[132px]',
        )}
      >
        {lines.map((l) => (
          <path
            key={l.key}
            d={l.d}
            fill="none"
            stroke={l.stroke}
            strokeWidth={l.width}
            strokeOpacity={l.opacity}
            strokeDasharray={l.dashed ? '4 4' : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {/* Single crisp coral fault marker when over today's limit */}
        {faultLine && (
          <g>
            <line
              x1={faultLine.x}
              y1={faultLine.y1}
              x2={faultLine.x}
              y2={faultLine.y2}
              stroke="var(--coral)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={faultLine.x} cy={faultLine.y1} r="2.8" fill="var(--coral)" />
          </g>
        )}

        {/* Decorative marigold datum point on calm/near horizon */}
        {datum && (
          <circle
            cx={datum.x}
            cy={datum.y}
            r="2.6"
            fill="var(--marigold)"
          />
        )}
      </svg>

      {/* Interactive what-if drag rail */}
      {interactive && (
        <div className="border-t border-[var(--line)] px-3 py-1.5 sm:px-4">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
            <span className="truncate">
              {isPreview
                ? `What if I spend ${money(previewExtra)} more? Release or Esc.`
                : 'Drag: What if I spend $20 more?'}
            </span>
            <span className="money shrink-0 text-[var(--ink-2)]">
              {isPreview ? `+${money(previewExtra)}` : `$0 – $${maxPreview}`}
            </span>
          </div>

          <div
            ref={trackRef}
            className="relative mx-4 flex h-11 items-center"
            onPointerDown={(e) => {
              // Allow clicking/touching anywhere on the rail to begin preview drag immediately
              if (e.target === e.currentTarget || e.target.dataset?.rail) {
                onHandlePointerDown(e);
              }
            }}
            onPointerMove={onHandlePointerMove}
            onPointerUp={releaseDrag}
            onPointerCancel={releaseDrag}
          >
            {/* Thin 1px instrument rail */}
            <div data-rail="1" className="h-[1.5px] w-full bg-[var(--line-strong)]" />
            {/* Active coral preview segment */}
            <div
              data-rail="1"
              className="pointer-events-none absolute left-0 h-[2.5px] bg-[var(--coral)]"
              style={{ width: `${pct}%` }}
            />

            {/* 44x44 touch target slider handle */}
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
              className="group absolute top-0 grid size-11 cursor-grab place-items-center rounded-full active:cursor-grabbing"
            >
              <span
                className={cx(
                  'grid h-5 w-8 place-items-center rounded-full border transition-transform duration-150',
                  isPreview
                    ? 'scale-105 border-[var(--coral)] bg-[var(--coral)] text-[var(--coral-ink)]'
                    : 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] group-hover:scale-105',
                )}
              >
                <span className="flex gap-[2px]" aria-hidden="true">
                  <span className="h-2 w-[1.2px] bg-current opacity-80" />
                  <span className="h-2 w-[1.2px] bg-current opacity-80" />
                </span>
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
