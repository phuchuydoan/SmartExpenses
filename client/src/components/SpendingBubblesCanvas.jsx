import { useEffect, useMemo, useRef, useState } from 'react';
import { forceCollide, forceSimulation, forceX, forceY } from 'd3-force';
import { money } from '../lib/format.js';
import { layoutRadii } from '../lib/bubbles.js';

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

function truncateLabel(name, maxChars) {
  if (!name || name.length <= maxChars) return name;
  return `${name.slice(0, Math.max(3, maxChars - 1))}…`;
}

/**
 * Interactive SVG bubble field powered by d3-force (lazy-loaded only when rendered).
 * - Non-overlapping guaranteed via forceCollide + wall containment
 * - Direct DOM transform updates for smooth 60fps
 * - Pauses off-screen (IntersectionObserver), when `paused` is true, or under prefers-reduced-motion
 * - Touch drag uses touch-action: none only on the bubbles so vertical page scrolling is never blocked
 */
export default function SpendingBubblesCanvas({
  items,
  selectedId,
  onSelect,
  paused = false,
}) {
  const reduced = useReducedMotion();
  const wrapRef = useRef(null);
  const svgRef = useRef(null);
  const nodeElsRef = useRef(new Map());
  const simRef = useRef(null);
  const nodesRef = useRef([]);
  const dragRef = useRef(null);

  const [size, setSize] = useState({ width: 343, height: 300 });
  const [inView, setInView] = useState(true);
  const [draggingId, setDraggingId] = useState(null);

  // Measure container width responsively
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => {
      const w = Math.max(280, Math.round(el.clientWidth));
      const h = w < 480 ? 310 : w < 768 ? 330 : 350;
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Pause simulation whenever scrolled off-screen
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const bubbles = useMemo(
    () => layoutRadii(items, size.width, size.height),
    [items, size.width, size.height],
  );

  // Initialize and run d3-force layout
  useEffect(() => {
    const { width, height } = size;
    if (!bubbles.length || width <= 0 || height <= 0) return undefined;

    const prevMap = new Map(nodesRef.current.map((n) => [n.id, n]));
    const cx = width / 2;
    const cy = height / 2;

    const nodes = bubbles.map((b, idx) => {
      const prev = prevMap.get(b.id);
      const angle = (idx / Math.max(1, bubbles.length)) * Math.PI * 2;
      const spread = Math.min(width, height) * 0.22;
      return {
        ...b,
        phase: idx * 1.37 + 0.4,
        x: prev ? Math.max(b.r + 8, Math.min(width - b.r - 8, prev.x)) : cx + Math.cos(angle) * spread,
        y: prev ? Math.max(b.r + 8, Math.min(height - b.r - 8, prev.y)) : cy + Math.sin(angle) * spread * 0.75,
        vx: 0,
        vy: 0,
      };
    });
    nodesRef.current = nodes;

    const pad = 10;
    const clampPositions = () => {
      for (const n of nodes) {
        const minX = n.r + pad;
        const maxX = width - n.r - pad;
        const minY = n.r + pad;
        const maxY = height - n.r - pad;
        if (n.x < minX) { n.x = minX; n.vx *= -0.35; }
        else if (n.x > maxX) { n.x = maxX; n.vx *= -0.35; }
        if (n.y < minY) { n.y = minY; n.vy *= -0.35; }
        else if (n.y > maxY) { n.y = maxY; n.vy *= -0.35; }
      }
    };

    const paint = () => {
      for (const n of nodes) {
        const el = nodeElsRef.current.get(n.id);
        if (el) {
          el.setAttribute('transform', `translate(${n.x.toFixed(2)}, ${n.y.toFixed(2)})`);
        }
      }
    };

    const sim = forceSimulation(nodes)
      .force('x', forceX(cx).strength(0.045))
      .force('y', forceY(cy).strength(0.06))
      .force('collide', forceCollide((d) => d.r + 5).strength(1).iterations(4))
      .velocityDecay(0.32)
      .stop();

    // Settle initial non-overlapping arrangement synchronously before first paint
    for (let i = 0; i < 140; i += 1) {
      sim.tick();
      clampPositions();
    }
    paint();

    simRef.current = sim;

    // Under prefers-reduced-motion, keep bubbles completely still after static packing
    if (reduced) {
      return () => {
        sim.stop();
        simRef.current = null;
      };
    }

    let raf = 0;
    const start = performance.now();

    const step = (now) => {
      if (!inView || paused) {
        raf = 0;
        return;
      }
      const t = (now - start) / 1000;
      const isDragging = Boolean(dragRef.current);

      // Calm ambient drift force (skipped for actively dragged bubble)
      for (const n of nodes) {
        if (n.fx != null) continue;
        n.vx += Math.sin(t * 0.55 + n.phase) * 0.018;
        n.vy += Math.cos(t * 0.48 + n.phase * 1.2) * 0.015;
      }

      sim.alpha(isDragging ? 0.32 : 0.08);
      sim.tick();
      clampPositions();
      paint();

      raf = requestAnimationFrame(step);
    };

    if (inView && !paused) {
      raf = requestAnimationFrame(step);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      sim.stop();
      simRef.current = null;
    };
  }, [bubbles, size, reduced, inView, paused]);

  const toSvgCoords = (clientX, clientY) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: size.width / 2, y: size.height / 2 };
    return {
      x: ((clientX - rect.left) / rect.width) * size.width,
      y: ((clientY - rect.top) / rect.height) * size.height,
    };
  };

  const handlePointerDown = (bubble, e) => {
    const node = nodesRef.current.find((n) => n.id === bubble.id);
    if (!node) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pt = toSvgCoords(e.clientX, e.clientY);
    dragRef.current = {
      id: bubble.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: node.x - pt.x,
      offsetY: node.y - pt.y,
      moved: false,
    };
    node.fx = node.x;
    node.fy = node.y;
    setDraggingId(bubble.id);
  };

  const handlePointerMove = (bubble, e) => {
    const d = dragRef.current;
    if (!d || d.id !== bubble.id || d.pointerId !== e.pointerId) return;
    const node = nodesRef.current.find((n) => n.id === bubble.id);
    if (!node) return;

    const dist = Math.hypot(e.clientX - d.startClientX, e.clientY - d.startClientY);
    if (dist >= 6) d.moved = true;

    const pt = toSvgCoords(e.clientX, e.clientY);
    const pad = 10;
    const nx = Math.max(node.r + pad, Math.min(size.width - node.r - pad, pt.x + d.offsetX));
    const ny = Math.max(node.r + pad, Math.min(size.height - node.r - pad, pt.y + d.offsetY));
    node.fx = nx;
    node.fy = ny;
    node.x = nx;
    node.y = ny;

    // Tick collision resolution immediately so dragging feels zero-latency and neighbors never overlap
    if (simRef.current) {
      simRef.current.alpha(0.32);
      for (let i = 0; i < (reduced ? 6 : 2); i += 1) simRef.current.tick();
      for (const n of nodesRef.current) {
        n.x = Math.max(n.r + pad, Math.min(size.width - n.r - pad, n.x));
        n.y = Math.max(n.r + pad, Math.min(size.height - n.r - pad, n.y));
        const el = nodeElsRef.current.get(n.id);
        if (el) el.setAttribute('transform', `translate(${n.x.toFixed(2)}, ${n.y.toFixed(2)})`);
      }
    }
  };

  const handlePointerUp = (bubble, e) => {
    const d = dragRef.current;
    if (!d || d.id !== bubble.id || d.pointerId !== e.pointerId) return;
    const node = nodesRef.current.find((n) => n.id === bubble.id);
    if (node) {
      node.fx = null;
      node.fy = null;
    }
    const wasTap = !d.moved;
    dragRef.current = null;
    setDraggingId(null);
    if (wasTap) onSelect(bubble.id);
  };

  const handleKeyDown = (bubble, e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(bubble.id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onSelect(null);
    }
  };

  return (
    <div
      ref={wrapRef}
      style={{ touchAction: 'pan-y' }}
      className="relative w-full overflow-hidden border-b border-[var(--line)] bg-[var(--surface)] select-none"
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${size.width} ${size.height}`}
        width={size.width}
        height={size.height}
        role="group"
        aria-label="Monthly spending bubbles by category"
        className="block h-auto w-full"
        onClick={(e) => {
          if (e.target === svgRef.current) onSelect(null);
        }}
      >
        <defs>
          <radialGradient id="ss-bubble-teal" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="var(--bubble-teal-core)" />
            <stop offset="100%" stopColor="var(--bubble-teal-edge)" />
          </radialGradient>
          <radialGradient id="ss-bubble-sky" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="var(--bubble-sky-core)" />
            <stop offset="100%" stopColor="var(--bubble-sky-edge)" />
          </radialGradient>
          <radialGradient id="ss-bubble-over" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="var(--bubble-over-core)" />
            <stop offset="100%" stopColor="var(--bubble-over-edge)" />
          </radialGradient>
        </defs>

        {bubbles.map((b) => {
          const isSelected = selectedId === b.id;
          const isDragging = draggingId === b.id;
          const fill = b.overBudget
            ? 'url(#ss-bubble-over)'
            : b.tone === 'teal'
              ? 'url(#ss-bubble-teal)'
              : 'url(#ss-bubble-sky)';
          const stroke = b.overBudget
            ? 'var(--coral)'
            : isSelected
              ? 'var(--ink)'
              : b.tone === 'teal'
                ? 'var(--bubble-rim)'
                : 'var(--contour)';
          const maxChars = b.r >= 62 ? 15 : b.r >= 46 ? 11 : b.r >= 34 ? 8 : 6;
          const showOverTextInside = b.overBudget && b.r >= 44;
          const showNameInside = b.r >= 26;
          const amountFont = b.r >= 58 ? 15 : b.r >= 42 ? 13 : b.r >= 32 ? 11.5 : 10.5;
          const nameFont = b.r >= 58 ? 11.5 : b.r >= 34 ? 10.5 : 9;

          const ariaLabel = [
            b.name,
            `spent ${money(b.spent)}`,
            b.budget !== null ? `of ${money(b.budget)} budget` : 'no budget set',
            b.overBudget
              ? `Over budget by ${money(Math.abs(b.remaining))}`
              : b.remaining !== null
                ? `${money(b.remaining)} remaining`
                : null,
          ]
            .filter(Boolean)
            .join(', ');

          return (
            <g
              key={b.id}
              ref={(el) => {
                if (el) nodeElsRef.current.set(b.id, el);
                else nodeElsRef.current.delete(b.id);
              }}
              role="button"
              tabIndex={0}
              aria-label={ariaLabel}
              aria-pressed={isSelected}
              style={{
                touchAction: 'none',
                cursor: isDragging ? 'grabbing' : 'grab',
                outline: 'none',
              }}
              onPointerDown={(e) => handlePointerDown(b, e)}
              onPointerMove={(e) => handlePointerMove(b, e)}
              onPointerUp={(e) => handlePointerUp(b, e)}
              onPointerCancel={(e) => handlePointerUp(b, e)}
              onKeyDown={(e) => handleKeyDown(b, e)}
              className="bubble-node"
            >
              {/* Over-budget outer coral halo ring */}
              {b.overBudget && (
                <circle
                  r={b.r + 3.5}
                  fill="none"
                  stroke="var(--coral)"
                  strokeWidth="1"
                  strokeOpacity="0.65"
                  strokeDasharray="3 3"
                />
              )}

              {/* Selection hairline ring */}
              {isSelected && (
                <circle
                  r={b.r + (b.overBudget ? 7 : 4.5)}
                  fill="none"
                  stroke="var(--ink)"
                  strokeWidth="1.25"
                />
              )}

              {/* Main translucent bubble */}
              <circle
                r={b.r}
                fill={fill}
                stroke={stroke}
                strokeWidth={b.overBudget ? 2 : isSelected ? 1.6 : 1.15}
              />

              {/* Subtle top-left specular crescent highlight */}
              <path
                d={`M ${(-b.r * 0.58).toFixed(1)} ${(-b.r * 0.34).toFixed(1)} A ${(b.r * 0.72).toFixed(1)} ${(b.r * 0.72).toFixed(1)} 0 0 1 ${(b.r * 0.16).toFixed(1)} ${(-b.r * 0.68).toFixed(1)}`}
                fill="none"
                stroke="var(--bubble-highlight)"
                strokeWidth="1.2"
                strokeLinecap="round"
                pointerEvents="none"
              />

              {/* Crisp text inside bubble */}
              {showNameInside && (
                <text
                  y={showOverTextInside ? -11 : -4}
                  textAnchor="middle"
                  fill="var(--ink)"
                  fontSize={nameFont}
                  fontWeight="500"
                  fontFamily="var(--font-sans)"
                  pointerEvents="none"
                >
                  {truncateLabel(b.name, maxChars)}
                </text>
              )}

              <text
                y={showNameInside ? (showOverTextInside ? 6 : 12) : 4}
                textAnchor="middle"
                fill={b.overBudget ? 'var(--coral-text)' : 'var(--ink)'}
                fontSize={amountFont}
                fontWeight="600"
                className="money"
                pointerEvents="none"
              >
                {money(b.spent, { cents: b.spent < 100 && b.r >= 40 })}
              </text>

              {showOverTextInside && (
                <text
                  y={21}
                  textAnchor="middle"
                  fill="var(--coral-text)"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                  pointerEvents="none"
                >
                  Over budget
                </text>
              )}

              {/* Compact over-budget caption right below small bubbles so words are always visible */}
              {b.overBudget && !showOverTextInside && (
                <text
                  y={b.r + 13}
                  textAnchor="middle"
                  fill="var(--coral-text)"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                  pointerEvents="none"
                >
                  Over budget
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
