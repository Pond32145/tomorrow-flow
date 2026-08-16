import { LANE_COLORS, type LaidOutCommit } from "@/lib/graph";

export const GRAPH_ROW_HEIGHT = 32;
const COL = 12;

export function GraphLane({ commit, maxLanes }: { commit: LaidOutCommit; maxLanes: number }) {
  const height = GRAPH_ROW_HEIGHT;
  const width = Math.max(maxLanes, 1) * COL + 12;
  const color = LANE_COLORS[commit.lane % LANE_COLORS.length];
  const x = (lane: number) => 8 + lane * COL;
  const isHead = commit.refs.includes("HEAD");
  const mid = height / 2;

  return (
    <svg width={width} height={height} className="shrink-0" aria-hidden="true">
      {commit.through.map((lane) => (
        <line
          key={`t-${lane}`}
          x1={x(lane)}
          y1={0}
          x2={x(lane)}
          y2={height}
          stroke={LANE_COLORS[lane % LANE_COLORS.length]}
          strokeWidth="2"
        />
      ))}
      {commit.merges.map((link) => (
        <path
          key={`${link.from}-${link.to}`}
          d={`M ${x(link.from)} ${mid} C ${x(link.from)} ${height - 4}, ${x(link.to)} ${4}, ${x(link.to)} ${height}`}
          fill="none"
          stroke={LANE_COLORS[link.to % LANE_COLORS.length]}
          strokeWidth="2"
        />
      ))}
      <circle
        cx={x(commit.lane)}
        cy={mid}
        r={isHead ? 4 : 3.2}
        fill={color}
        stroke={isHead ? "var(--foreground)" : color}
        strokeWidth={isHead ? 1.4 : 0}
      />
    </svg>
  );
}
