import type { GraphCommit } from "@/types/git";

export interface GraphLink {
  from: number;
  to: number;
}

export interface LaidOutCommit extends GraphCommit {
  lane: number;
  laneCount: number;
  through: number[];
  merges: GraphLink[];
}

export function layoutGraph(commits: GraphCommit[]): LaidOutCommit[] {
  const active: (string | null)[] = [];
  const rows: LaidOutCommit[] = [];

  for (const commit of commits) {
    let lane = active.findIndex((value) => value === commit.sha);
    if (lane === -1) {
      lane = active.findIndex((value) => value === null);
      if (lane === -1) {
        active.push(commit.sha);
        lane = active.length - 1;
      } else {
        active[lane] = commit.sha;
      }
    }

    const through = active
      .map((value, index) => (value || index === lane ? index : -1))
      .filter((index) => index >= 0);

    const merges: GraphLink[] = [];
    const parents = commit.parents;

    if (parents[0]) {
      active[lane] = parents[0];
    } else {
      active[lane] = null;
    }

    for (let index = 1; index < parents.length; index += 1) {
      const parent = parents[index];
      let parentLane = active.findIndex((value) => value === parent);
      if (parentLane === -1) {
        parentLane = active.findIndex((value) => value === null);
        if (parentLane === -1) {
          active.push(parent);
          parentLane = active.length - 1;
        } else {
          active[parentLane] = parent;
        }
      }
      merges.push({ from: lane, to: parentLane });
    }

    rows.push({
      ...commit,
      lane,
      laneCount: Math.max(active.length, 1),
      through,
      merges,
    });
  }

  return rows;
}

export const LANE_COLORS = [
  "#e39b2b",
  "#d7c13a",
  "#d35f5f",
  "#c17ec9",
  "#6aa9e8",
  "#5cbf9a",
  "#e08a5a",
];
