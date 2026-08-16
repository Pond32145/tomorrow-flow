import { create } from "zustand";
import { gitApi } from "@/lib/git";
import type { AppSettings, GitIdentity } from "@/types/git";

export const defaultSettings: AppSettings = {
  theme: "dark",
  gitExecutable: "",
  defaultBranch: "main",
  notifications: true,
  diffContext: 3,
};

interface SettingsState {
  settings: AppSettings;
  identity: GitIdentity;
  setSettings: (settings: AppSettings) => void;
  setIdentity: (identity: GitIdentity) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: defaultSettings,
  identity: { userName: "", userEmail: "", defaultBranch: "main" },
  setSettings: (settings) => set({ settings }),
  setIdentity: (identity) => set({ identity }),
}));

export function applyTheme(theme: string) {
  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  const resolved = theme === "system" ? (prefersLight ? "light" : "dark") : theme;
  document.documentElement.setAttribute("data-theme", resolved === "light" ? "light" : "dark");
}

export async function loadSettings() {
  try {
    const settings = await gitApi.getSettings();
    useSettingsStore.getState().setSettings(settings);
    applyTheme(settings.theme);
  } catch {
    applyTheme("dark");
  }
  try {
    const identity = await gitApi.getIdentity();
    useSettingsStore.getState().setIdentity(identity);
  } catch {
    // Git identity is optional until the user commits.
  }
}

export function notifyEnabled() {
  return useSettingsStore.getState().settings.notifications;
}
