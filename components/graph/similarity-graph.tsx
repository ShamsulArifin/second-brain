'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { computeConnections } from '@/lib/similarity';
import type { Entry } from '@/lib/types';

interface Node {
  id: string;
  label: string;
  x: number;
  y: number;
  degree: number;
  group: string;
}

interface Edge {
  source: string;
  target: string;
  score: number;
  explicit: boolean;
}

interface Point {
  x: number;
  y: number;
}

type Drag =
  | { kind: 'node'; id: string; pointerId: number; start: Point; origin: Point; moved: boolean }
  | { kind: 'pan'; pointerId: number; start: Point; origin: Point; moved: boolean }
  | null;

const WIDTH = 900;
const HEIGHT = 620;
const REPULSION = 8500;
const SPRING_LENGTH = 130;
const SPRING_STRENGTH = 0.006;
const GRAVITY = 0.0007;
const DAMPING = 0.86;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function SimilarityGraph({ entries }: { entries: Entry[] }) {
  const { openInspector } = useApp();
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<Drag>(null);
  const pinnedRef = useRef<Set<string>>(new Set());
  const velocityRef = useRef<Map<string, Point>>(new Map());
  const [physics, setPhysics] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<Point>({ x: 0, y: 0 });
  const [hovered, setHovered] = useState<string | null>(null);
  const [positions, setPositions] = useState<Record<string, Point>>({});

  const { nodes: layoutNodes, edges } = useMemo(() => {
    const visible = [...entries].sort((a, b) => a.createdAt - b.createdAt).slice(-80);
    const byId = new Map(visible.map((entry) => [entry.id, entry]));
    const pairs = new Map<string, Edge>();

    const addEdge = (source: string, target: string, score: number, explicit: boolean) => {
      if (!byId.has(source) || !byId.has(target) || source === target) return;
      const key = [source, target].sort().join('|');
      const existing = pairs.get(key);
      if (!existing || score > existing.score || (explicit && !existing.explicit)) {
        pairs.set(key, {
          source,
          target,
          score: Math.max(score, existing?.score ?? 0),
          explicit: explicit || !!existing?.explicit,
        });
      }
    };

    for (const entry of visible) {
      for (const linkedId of entry.linkedIds) addEdge(entry.id, linkedId, 1, true);
      for (const connection of computeConnections(entry, visible)) {
        addEdge(entry.id, connection.entryId, connection.score, false);
      }
    }

    const degree = new Map<string, number>();
    for (const edge of pairs.values()) {
      degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
      degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
    }

    const groups = new Map<string, Entry[]>();
    for (const entry of visible) {
      const group = entry.manualTags[0] ?? entry.autoTags[0] ?? 'ungrouped';
      const list = groups.get(group) ?? [];
      list.push(entry);
      groups.set(group, list);
    }

    const nodeList: Node[] = [];
    const groupNames = [...groups.keys()].sort();
    groupNames.forEach((group, groupIndex) => {
      const angle = (groupIndex / groupNames.length) * Math.PI * 2 - Math.PI / 2;
      const centerX = WIDTH / 2 + Math.cos(angle) * 235;
      const centerY = HEIGHT / 2 + Math.sin(angle) * 180;
      (groups.get(group) ?? []).forEach((entry, index) => {
        const spiral = index === 0 ? 0 : 18 * Math.sqrt(index);
        const spin = index * 2.39996;
        nodeList.push({
          id: entry.id,
          label: entry.content.replace(/[#@][\p{L}\p{N}_-]+/gu, '').trim().slice(0, 22),
          x: centerX + Math.cos(spin) * spiral,
          y: centerY + Math.sin(spin) * spiral,
          degree: degree.get(entry.id) ?? 0,
          group,
        });
      });
    });

    return { nodes: nodeList, edges: [...pairs.values()] };
  }, [entries]);

  useEffect(() => {
    setPositions((current) => {
      const next: Record<string, Point> = {};
      for (const node of layoutNodes) {
        next[node.id] = current[node.id] ?? { x: node.x, y: node.y };
      }
      return next;
    });
  }, [layoutNodes]);

  /** Lightweight force-directed physics: repulsion, springs, gravity and damping. */
  useEffect(() => {
    if (!physics || layoutNodes.length === 0) return;
    let frame = 0;

    const tick = () => {
      setPositions((current) => {
        const next: Record<string, Point> = { ...current };
        const force = new Map<string, Point>();
        for (const node of layoutNodes) {
          if (!next[node.id]) next[node.id] = { x: node.x, y: node.y };
          force.set(node.id, { x: 0, y: 0 });
        }

        for (let i = 0; i < layoutNodes.length; i += 1) {
          for (let j = i + 1; j < layoutNodes.length; j += 1) {
            const a = next[layoutNodes[i].id];
            const b = next[layoutNodes[j].id];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let distance = Math.hypot(dx, dy);
            if (distance < 0.01) {
              dx = 1;
              dy = 0;
              distance = 1;
            }
            const strength = Math.min(REPULSION / (distance * distance), 4);
            const fx = (dx / distance) * strength;
            const fy = (dy / distance) * strength;
            const fa = force.get(layoutNodes[i].id)!;
            const fb = force.get(layoutNodes[j].id)!;
            fa.x -= fx; fa.y -= fy;
            fb.x += fx; fb.y += fy;
          }
        }

        for (const edge of edges) {
          const a = next[edge.source];
          const b = next[edge.target];
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.max(1, Math.hypot(dx, dy));
          const strength = (distance - SPRING_LENGTH) * SPRING_STRENGTH * (edge.explicit ? 1.5 : 1);
          const fx = (dx / distance) * strength;
          const fy = (dy / distance) * strength;
          const fa = force.get(edge.source);
          const fb = force.get(edge.target);
          if (fa && fb) {
            fa.x += fx; fa.y += fy;
            fb.x -= fx; fb.y -= fy;
          }
        }

        for (const node of layoutNodes) {
          if (pinnedRef.current.has(node.id)) continue;
          const point = next[node.id];
          const f = force.get(node.id)!;
          f.x += (WIDTH / 2 - point.x) * GRAVITY;
          f.y += (HEIGHT / 2 - point.y) * GRAVITY;
          const previous = velocityRef.current.get(node.id) ?? { x: 0, y: 0 };
          const velocity = { x: (previous.x + f.x) * DAMPING, y: (previous.y + f.y) * DAMPING };
          velocityRef.current.set(node.id, velocity);
          next[node.id] = {
            x: clamp(point.x + velocity.x, 30, WIDTH - 30),
            y: clamp(point.y + velocity.y, 30, HEIGHT - 30),
          };
        }
        return next;
      });
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [physics, layoutNodes, edges]);

  const nodes = layoutNodes.map((node) => ({ ...node, ...(positions[node.id] ?? {}) }));
  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  const toSvgPoint = useCallback((event: { clientX: number; clientY: number }): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const matrix = svg.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const transformed = point.matrixTransform(matrix.inverse());
    return { x: transformed.x, y: transformed.y };
  }, []);

  const applyZoom = useCallback(
    (factor: number, center?: Point) => {
      const nextZoom = clamp(zoom * factor, 0.6, 3);
      const viewWidth = WIDTH / zoom;
      const viewHeight = HEIGHT / zoom;
      const nextWidth = WIDTH / nextZoom;
      const nextHeight = HEIGHT / nextZoom;
      const anchor = center ?? { x: view.x + viewWidth / 2, y: view.y + viewHeight / 2 };
      const ratioX = (anchor.x - view.x) / viewWidth;
      const ratioY = (anchor.y - view.y) / viewHeight;
      setView({ x: anchor.x - ratioX * nextWidth, y: anchor.y - ratioY * nextHeight });
      setZoom(nextZoom);
    },
    [zoom, view],
  );

  const onNodePointerDown = (event: React.PointerEvent<SVGGElement>, node: Node) => {
    event.stopPropagation();
    try {
      svgRef.current?.setPointerCapture(event.pointerId);
    } catch {
      /* Synthetic or cancelled pointer events have no active capture. */
    }
    pinnedRef.current.add(node.id);
    velocityRef.current.set(node.id, { x: 0, y: 0 });
    dragRef.current = {
      kind: 'node',
      id: node.id,
      pointerId: event.pointerId,
      start: toSvgPoint(event),
      origin: { x: node.x, y: node.y },
      moved: false,
    };
  };

  const onBackgroundPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    try {
      svgRef.current?.setPointerCapture(event.pointerId);
    } catch {
      /* Synthetic or cancelled pointer events have no active capture. */
    }
    dragRef.current = {
      kind: 'pan',
      pointerId: event.pointerId,
      start: toSvgPoint(event),
      origin: { ...view },
      moved: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const point = toSvgPoint(event);
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;

    if (drag.kind === 'node') {
      setPositions((current) => ({
        ...current,
        [drag.id]: { x: drag.origin.x + dx, y: drag.origin.y + dy },
      }));
    } else {
      setView({
        x: drag.origin.x - dx,
        y: drag.origin.y - dy,
      });
    }
  };

  const onPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.kind === 'node') {
      pinnedRef.current.delete(drag.id);
      if (!drag.moved) openInspector(drag.id);
    }
    dragRef.current = null;
    if (svgRef.current?.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId);
    }
  };

  const relayout = () => {
    velocityRef.current.clear();
    pinnedRef.current.clear();
    const initial: Record<string, Point> = {};
    for (const node of layoutNodes) initial[node.id] = { x: node.x, y: node.y };
    setPositions(initial);
    setView({ x: 0, y: 0 });
    setZoom(1);
  };

  if (entries.length === 0) {
    return <p className="text-xs text-neutral-400">Capture a few entries to see connections appear here.</p>;
  }

  const viewWidth = WIDTH / zoom;
  const viewHeight = HEIGHT / zoom;
  const near = (id: string) => !hovered || hovered === id || edges.some(
    (edge) =>
      (edge.source === hovered && edge.target === id) || (edge.target === hovered && edge.source === id),
  );

  return (
    <div className="graph-surface surface overflow-hidden rounded-lg">
      <div className="relative min-h-120 sm:min-h-140">
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${viewWidth} ${viewHeight}`}
          className="h-auto w-full cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'pan-y' }}
          onPointerDown={onBackgroundPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(event) => {
            event.preventDefault();
            applyZoom(event.deltaY > 0 ? 0.9 : 1.1, toSvgPoint(event));
          }}
          role="img"
          aria-label="Interactive similarity graph"
        >
          {edges.map((edge) => {
            const source = nodeMap.get(edge.source);
            const target = nodeMap.get(edge.target);
            if (!source || !target) return null;
            const active = !hovered || edge.source === hovered || edge.target === hovered;
            return (
              <line
                key={`${edge.source}-${edge.target}`}
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
                stroke={edge.explicit ? '#171717' : '#a3a3a3'}
                strokeOpacity={active ? (edge.explicit ? 0.7 : 0.25 + edge.score * 0.35) : 0.08}
                strokeWidth={active ? (edge.explicit ? 1.6 : 0.6 + edge.score * 1.5) : 0.5}
              />
            );
          })}
          {nodes.map((node) => (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onPointerDown={(event) => onNodePointerDown(event, node)}
              onPointerEnter={() => setHovered(node.id)}
              onPointerLeave={() => setHovered(null)}
              className="cursor-pointer"
              style={{ touchAction: 'none', opacity: near(node.id) ? 1 : 0.25 }}
            >
              <circle
                r={5 + Math.min(node.degree, 8) * 0.8}
                fill={node.degree > 0 ? '#171717' : '#a3a3a3'}
                className="dark:fill-neutral-100"
              />
              <text
                y={-12 - Math.min(node.degree, 8) * 0.8}
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
                className="fill-neutral-500 dark:fill-neutral-400"
              >
                {node.label}
              </text>
              <title>{node.label}</title>
            </g>
          ))}
        </svg>

        <div className="absolute right-2 bottom-2 flex gap-1 rounded-md border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-900">
          <button
            type="button"
            className="icon-button h-7 w-7"
            title={physics ? 'Pause physics' : 'Resume physics'}
            onClick={() => setPhysics((value) => !value)}
          >
            {physics ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            className="icon-button h-7 w-7"
            title="Re-arrange nodes"
            onClick={relayout}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className="icon-button h-7 w-7"
            title="Zoom in"
            onClick={() => applyZoom(1.25)}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className="icon-button h-7 w-7"
            title="Zoom out"
            onClick={() => applyZoom(0.8)}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            className="icon-button h-7 w-7"
            title="Reset view"
            onClick={relayout}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-neutral-200 px-3 py-2 text-[10px] text-neutral-400 dark:border-neutral-800">
        <span>{nodes.length} nodes</span>
        <span>{edges.length} connections</span>
        <span>Physics layout · drag nodes · pan background · scroll to zoom · click a node to inspect</span>
      </div>
    </div>
  );
}
