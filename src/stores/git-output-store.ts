import { create } from "zustand";
import type { GitOutputEvent } from "@/types/git";

export interface GitOutputEntry extends GitOutputEvent {
  id: string;
  timestamp: number;
}

interface GitOutputState {
  entries: GitOutputEntry[];
  add: (event: GitOutputEvent) => void;
  clear: () => void;
}

export const useGitOutputStore = create<GitOutputState>((set) => ({
  entries: [],
  add: (event) =>
    set((state) => ({
      entries: [
        ...state.entries,
        {
          ...event,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          timestamp: Date.now(),
        },
      ].slice(-200),
    })),
  clear: () => set({ entries: [] }),
}));
