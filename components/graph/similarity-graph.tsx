'use client';

import { useMemo } from 'react';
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

const WIDTH = 900;
const HEIGHT = 620;

export function SimilarityGraph({ entries }: { entries: Entry[] }) {
  const { openInspector } = useApp();
  const { nodes, edges } = useMemo(() => {
    const visible = [...entries].sort((a, b) => a.createdAt - b.createdAt).slice(-80);
    const byId = new Map(visible.map((entry) => [entry.id, entry]));
    const pairs = new Map<string, Edge>();

    const addEdge = (source: string, target: string, score: number, explicit: boolean) => {
      if (!byId.has(source) || !byId.has(target) || source === target) return;
      const key = [source, target].sort().join('|');
      const existing = pairs.get(key);
      if (!existing || score > existing.score || (explicit && !existing.explicit)) {
        pairs.set(key, { source, target, score: Math.max(score, existing?.score ?? 0), explicit: explicit || !!existing?.explicit });
      }
    };

    for (const entry of visible) {
      for (const linkedId of entry.linkedIds) addEdge(entry.id, linkedId, 1, true);
      for (const connection of computeConnections(entry, visible)) {
        addEdge(entry.id, connection.entryId, connection.score, false);
      }
    }

    const edgeList = [...pairs.values()];
    const degree = new Map<string, number>();
    for (const edge of edgeList) {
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
      const members = groups.get(group) ?? [];
      members.forEach((entry, index) => {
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

    return { nodes: nodeList, edges: edgeList };
  }, [entries]);

  if (entries.length === 0) {
    return <p className="text-xs text-neutral-400">Capture a few entries to see connections appear here.</p>;
  }

  return (
    <div className="surface overflow-hidden rounded-lg">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label="Similarity graph">
        {edges.map((edge) => {
          const source = nodes.find((node) => node.id === edge.source);
          const target = nodes.find((node) => node.id === edge.target);
          if (!source || !target) return null;
          return (
            <line
              key={`${edge.source}-${edge.target}`}
              x1={source.x}
              y1={source.y}
              x2={target.x}
              y2={target.y}
              stroke={edge.explicit ? '#171717' : '#a3a3a3'}
              strokeOpacity={edge.explicit ? 0.7 : 0.25 + edge.score * 0.35}
              strokeWidth={edge.explicit ? 1.6 : 0.6 + edge.score * 1.5}
            />
          );
        })}
        {nodes.map((node) => (
          <g
            key={node.id}
            onClick={() => openInspector(node.id)}
            className="cursor-pointer"
            transform={`translate(${node.x}, ${node.y})`}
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
          </g>
        ))}
      </svg>
      <div className="flex items-center gap-4 border-t border-neutral-200 px-3 py-2 text-[10px] text-neutral-400 dark:border-neutral-800">
        <span>{nodes.length} nodes</span>
        <span>{edges.length} connections</span>
        <span>Solid = manual link · faint = similarity</span>
      </div>
    </div>
  );
}
