import { useEffect, useMemo, useRef, useState } from 'react';
import { forceCollide, forceSimulation, forceX, forceY } from 'd3-force';
import { money } from '../lib/format.js';
import { layoutRadii } from '../lib/bubbles.js';

const CANDY_FILLS = ['#4CE0C6', '#FFD23F', '#C4A5FF', '#FF9EC4', '#8BE0FF', '#8EF0B8'];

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
 * Playful Soft Neo-Brutalist d3-force bubble field (lazy-loaded).
 * Thick #14102B outlines, zero-blur hard offset drop shadows, flat candy fills,
 * zero overlap, zero-latency drag, off-screen pause, and reduced-motion support.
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

  const [size, setSize] = useState({ width: 343, height: 310 });
  const [inView, setInView] = useState(true);
  const [draggingId, setDraggingId] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => {
      const w = Math.max(280, Math.round(el.clientWidth));
      const h = w < 480 ? 320 : w < 768 ? 340 : 360;
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const bubbles = useMemo(
    () => layoutRadii(items, size.width, size.height),
    [items, size.width, size.height],
  );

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
        x: prev ? Math.max(b.r + 12, Math.min(width - b.r - 12, prev.x)) : cx + Math.cos(angle) * spread,
        y: prev ? Math.max(b.r + 12, Math.min(height - b.r - 12, prev.y)) : cy + Math.sin(angle) * spread * 0.75,
        vx: 0,
        vy: 0,
      };
    });
    nodesRef.current = nodes;

    const pad = 12;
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
        if (el) el.setAttribute('transform', `translate(${n.x.toFixed(2)}, ${n.y.toFixed(2)})`);
      }
    };

    const sim = forceSimulation(nodes)
      .force('x', forceX(cx).strength(0.045))
      .force('y', forceY(cy).strength(0.06))
      .force('collide', forceCollide((d) => d.r + 7).strength(1).iterations(4))
      .velocityDecay(0.32)
      .stop();

    for (let i = 0; i < 140; i += 1) {
      sim.tick();
      clampPositions();
    }
    paint();

    simRef.current = sim;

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

    if (inView && !paused) raf = requestAnimationFrame(step);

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
    const pad = 12;
    const nx = Math.max(node.r + pad, Math.min(size.width - node.r - pad, pt.x + d.offsetX));
    const ny = Math.max(node.r + pad, Math.min(size.height - node.r - pad, pt.y + d.offsetY));
    node.fx = nx;
    node.fy = ny;
    node.x = nx;
    node.y = ny;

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
      className="relative w-full overflow-hidden border-y-[2.5px] border-[var(--border-ink)] bg-[var(--bg)] select-none"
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
        {bubbles.map((b, idx) => {
          const isSelected = selectedId === b.id;
          const isDragging = draggingId === b.id;
          const fill = b.overBudget ? '#FF8773' : CANDY_FILLS[idx % CANDY_FILLS.length];
          const maxChars = b.r >= 62 ? 14 : b.r >= 46 ? 11 : b.r >= 34 ? 8 : 6;
          const showOverTextInside = b.overBudget && b.r >= 44;
          const showNameInside = b.r >= 26;
          const amountFont = b.r >= 58 ? 16 : b.r >= 42 ? 14 : b.r >= 32 ? 12 : 11;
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
              {/* Zero-blur hard neo-brutalist offset shadow */}
              <circle
                cx={isDragging ? 2 : 4}
                cy={isDragging ? 2 : 4}
                r={b.r}
                fill="#14102B"
                pointerEvents="none"
              />

              {/* Outer dashed ring for over-budget or selected state */}
              {(b.overBudget || isSelected) && (
                <circle
                  r={b.r + 5}
                  fill="none"
                  stroke={b.overBudget ? '#FF6B5B' : '#14102B'}
                  strokeWidth="2.5"
                  strokeDasharray={isSelected ? undefined : '5 4'}
                  pointerEvents="none"
                />
              )}

              {/* Flat vibrant sticker circle with thick #14102B border */}
              <circle
                className="bubble-main"
                r={b.r}
                fill={fill}
                stroke="#14102B"
                strokeWidth="2.8"
              />

              {/* Cartoon white shine arc */}
              <path
                d={`M ${(-b.r * 0.56).toFixed(1)} ${(-b.r * 0.34).toFixed(1)} A ${(b.r * 0.68).toFixed(1)} ${(b.r * 0.68).toFixed(1)} 0 0 1 ${(b.r * 0.1).toFixed(1)} ${(-b.r * 0.66).toFixed(1)}`}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="3"
                strokeLinecap="round"
                pointerEvents="none"
              />

              {showNameInside && (
                <text
                  y={showOverTextInside ? -11 : -4}
                  textAnchor="middle"
                  fill="#14102B"
                  fontSize={nameFont}
                  fontWeight="700"
                  fontFamily="var(--font-sans)"
                  pointerEvents="none"
                >
                  {truncateLabel(b.name, maxChars)}
                </text>
              )}

              <text
                y={showNameInside ? (showOverTextInside ? 6 : 13) : 4}
                textAnchor="middle"
                fill="#14102B"
                fontSize={amountFont}
                fontWeight="800"
                className="money"
                pointerEvents="none"
              >
                {money(b.spent, { cents: b.spent < 100 && b.r >= 40 })}
              </text>

              {showOverTextInside && (
                <text
                  y={21}
                  textAnchor="middle"
                  fill="#14102B"
                  fontSize="9.5"
                  fontWeight="800"
                  fontFamily="var(--font-display)"
                  pointerEvents="none"
                >
                  Over budget
                </text>
              )}

              {b.overBudget && !showOverTextInside && (
                <text
                  y={b.r + 16}
                  textAnchor="middle"
                  fill="#C4321E"
                  fontSize="10"
                  fontWeight="800"
                  fontFamily="var(--font-display)"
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
