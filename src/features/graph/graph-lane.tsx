import { LANE_COLORS, type LaidOutCommit } from "@/lib/graph";

export const GRAPH_ROW_HEIGHT = 32;
export const GRAPH_LANE_GAP = 6;
const PAD = 4;
const STROKE = 1.75;

function sCurve(x1: number, y1: number, x2: number, y2: number) {
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}

export function GraphLane({ commit, maxLanes }: { commit: LaidOutCommit; maxLanes: number }) {
  const height = GRAPH_ROW_HEIGHT;
  const width = Math.max(maxLanes, 1) * GRAPH_LANE_GAP + PAD * 2;
  const color = LANE_COLORS[commit.lane % LANE_COLORS.length];
  const x = (lane: number) => PAD + lane * GRAPH_LANE_GAP;
  const isHead = commit.refs.includes("HEAD");
  const mid = height / 2;
  const closed = new Set(commit.joins.map((link) => link.from));

  return (
    <svg
      width={width}
      height={height}
      className="shrink-0 overflow-visible"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      {commit.through.map((lane) => {
        const stroke = LANE_COLORS[lane % LANE_COLORS.length];
        const cx = x(lane);
        if (closed.has(lane)) {
          return null;
        }
        if (lane === commit.lane) {
          return (
            <path
              key={`t-${lane}`}
              d={
                commit.isBranchTip
                  ? commit.hasParent
                    ? `M ${cx} ${mid} L ${cx} ${height + 1}`
                    : ""
                  : commit.hasParent
                    ? `M ${cx} ${-1} L ${cx} ${height + 1}`
                    : `M ${cx} ${-1} L ${cx} ${mid}`
              }
              fill="none"
              stroke={stroke}
              strokeWidth={STROKE}
              strokeLinecap="round"
            />
          );
        }
        return (
          <line
            key={`t-${lane}`}
            x1={cx}
            y1={-1}
            x2={cx}
            y2={height + 1}
            stroke={stroke}
            strokeWidth={STROKE}
            strokeLinecap="round"
          />
        );
      })}
      {commit.joins.map((link) => (
        <path
          key={`j-${link.from}-${link.to}`}
          d={sCurve(x(link.from), -1, x(link.to), mid)}
          fill="none"
          stroke={LANE_COLORS[link.from % LANE_COLORS.length]}
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
      ))}
      {commit.merges.map((link) => (
        <path
          key={`m-${link.from}-${link.to}`}
          d={sCurve(x(link.from), mid, x(link.to), height + 1)}
          fill="none"
          stroke={LANE_COLORS[link.to % LANE_COLORS.length]}
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
      ))}
      <circle
        cx={x(commit.lane)}
        cy={mid}
        r={isHead ? 3.2 : 2.5}
        fill={color}
        stroke={isHead ? "var(--foreground)" : color}
        strokeWidth={isHead ? 1.2 : 0}
      />
    </svg>
  );
}
