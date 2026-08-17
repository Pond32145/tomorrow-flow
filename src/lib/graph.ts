import type { GraphCommit } from "@/types/git";

export interface GraphLink {
  from: number;
  to: number;
}

export interface LaidOutCommit extends GraphCommit {
  lane: number;
  laneCount: number;
  through: number[];
  joins: GraphLink[];
  merges: GraphLink[];
  hasParent: boolean;
  isBranchTip: boolean;
}

function firstEmpty(active: (string | null)[]): number {
  const hole = active.findIndex((value) => value === null);
  if (hole === -1) {
    active.push(null);
    return active.length - 1;
  }
  return hole;
}

function compactTrailing(active: (string | null)[]) {
  while (active.length > 1 && active[active.length - 1] === null) {
    active.pop();
  }
}

export function layoutGraph(commits: GraphCommit[]): LaidOutCommit[] {
  const active: (string | null)[] = [];
  const head = commits.find((commit) => commit.refs.includes("HEAD"));
  if (head) {
    active.push(head.sha);
  }

  const rows: LaidOutCommit[] = [];

  for (const commit of commits) {
    const incoming = active
      .map((value, index) => (value === commit.sha ? index : -1))
      .filter((index) => index >= 0);

    let lane: number;
    if (incoming.length > 0) {
      lane = incoming[0];
    } else {
      lane = firstEmpty(active);
      active[lane] = commit.sha;
    }

    const closed = incoming.filter((index) => index !== lane);
    const through = active
      .map((value, index) => (value !== null || index === lane ? index : -1))
      .filter((index) => index >= 0);

    const joins: GraphLink[] = closed.map((from) => ({ from, to: lane }));
    for (const index of closed) {
      active[index] = null;
    }

    const parents = commit.parents;
    if (parents[0]) {
      active[lane] = parents[0];
    } else {
      active[lane] = null;
    }

    const merges: GraphLink[] = [];
    for (let index = 1; index < parents.length; index += 1) {
      const parent = parents[index];
      let parentLane = active.findIndex((value) => value === parent);
      if (parentLane === -1) {
        parentLane = firstEmpty(active);
        active[parentLane] = parent;
      }
      merges.push({ from: lane, to: parentLane });
    }

    compactTrailing(active);

    const laneCount = Math.max(
      1,
      lane + 1,
      active.length,
      ...through.map((index) => index + 1),
      ...joins.map((link) => Math.max(link.from, link.to) + 1),
      ...merges.map((link) => Math.max(link.from, link.to) + 1),
    );

    rows.push({
      ...commit,
      lane,
      laneCount,
      through,
      joins,
      merges,
      hasParent: Boolean(parents[0]),
      isBranchTip: incoming.length === 0,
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
