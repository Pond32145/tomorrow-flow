import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { gitApi } from "@/lib/git";
import { modifierLabel } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import { applyTheme, useSettingsStore } from "@/stores/settings-store";
import { SHORTCUTS } from "@/lib/shortcuts";
import { AccountsPanel } from "@/features/settings/accounts-panel";

const SECTIONS = [
  "General",
  "Accounts",
  "Git",
  "Appearance",
  "Keyboard Shortcuts",
  "Repositories",
  "Diff",
  "Notifications",
  "Advanced",
] as const;

function sectionFromPayload(value: string | undefined): (typeof SECTIONS)[number] | null {
  if (!value) return null;
  const match = SECTIONS.find((item) => item === value || item.toLowerCase() === value.toLowerCase());
  return match ?? null;
}

export function SettingsDialog() {
  const open = useDialogStore((s) => s.dialog === "settings");
  const payload = useDialogStore((s) => s.payload);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const settings = useSettingsStore((s) => s.settings);
  const identity = useSettingsStore((s) => s.identity);
  const setSettings = useSettingsStore((s) => s.setSettings);
  const setIdentity = useSettingsStore((s) => s.setIdentity);
  const recents = useAppStore((s) => s.recents);
  const setRecents = useAppStore((s) => s.setRecents);
  const diffSideBySide = useAppStore((s) => s.diffSideBySide);
  const setDiffSideBySide = useAppStore((s) => s.setDiffSideBySide);
  const platform = useAppStore((s) => s.platform);
  const [section, setSection] = useState<(typeof SECTIONS)[number]>("General");
  const [updateMessage, setUpdateMessage] = useState("");
  const mod = modifierLabel(platform?.os ?? "linux");

  useEffect(() => {
    if (!open) return;
    setSection(sectionFromPayload(payload.section) ?? "General");
  }, [open, payload.section]);

  async function persistIdentity(next = identity) {
    const saved = await gitApi.setIdentity(next.userName, next.userEmail, next.defaultBranch);
    setIdentity(saved);
  }

  async function persistSettings(next = settings) {
    const saved = await gitApi.saveSettings(next);
    setSettings(saved);
    applyTheme(saved.theme);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent className="max-w-[640px] p-0">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle>Settings</DialogTitle>
        </DialogHeader>
        <div className="flex min-h-[360px] border-t border-border">
          <div className="w-44 border-r border-border py-2">
            {SECTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setSection(item)}
                className={cn(
                  "block w-full px-3 py-1.5 text-left text-[12.5px]",
                  section === item ? "bg-selected text-foreground" : "text-muted hover:bg-hover hover:text-foreground",
                )}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="flex-1 space-y-3 overflow-auto p-4 text-[12.5px]">
            {section === "General" ? (
              <>
                <div className="text-muted">Tomorrow Flow keeps Git data on this machine. There is no cloud account.</div>
                <div>Version 0.1.2</div>
              </>
            ) : null}
            {section === "Accounts" ? <AccountsPanel /> : null}
            {section === "Git" ? (
              <>
                <div className="space-y-1.5">
                  <Label>Git executable</Label>
                  <Input
                    value={settings.gitExecutable}
                    placeholder={platform?.gitExecutable || (platform?.os === "windows" ? "git.exe" : "git")}
                    onChange={(event) => setSettings({ ...settings, gitExecutable: event.target.value })}
                    onBlur={() => void persistSettings()}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Global username</Label>
                  <Input
                    value={identity.userName}
                    onChange={(event) => setIdentity({ ...identity, userName: event.target.value })}
                    onBlur={(event) =>
                      void persistIdentity({ ...useSettingsStore.getState().identity, userName: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Global email</Label>
                  <Input
                    value={identity.userEmail}
                    onChange={(event) => setIdentity({ ...identity, userEmail: event.target.value })}
                    onBlur={(event) =>
                      void persistIdentity({ ...useSettingsStore.getState().identity, userEmail: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Default branch</Label>
                  <Input
                    value={identity.defaultBranch}
                    onChange={(event) => setIdentity({ ...identity, defaultBranch: event.target.value })}
                    onBlur={(event) =>
                      void persistIdentity({
                        ...useSettingsStore.getState().identity,
                        defaultBranch: event.target.value,
                      })
                    }
                  />
                </div>
              </>
            ) : null}
            {section === "Appearance" ? (
              <div className="space-y-2">
                {(["dark", "light", "system"] as const).map((theme) => (
                  <label key={theme} className="flex items-center gap-2 capitalize">
                    <input
                      type="radio"
                      name="theme"
                      checked={settings.theme === theme}
                      onChange={() => void persistSettings({ ...settings, theme })}
                    />
                    {theme}
                  </label>
                ))}
              </div>
            ) : null}
            {section === "Keyboard Shortcuts" ? (
              <div className="space-y-1">
                {SHORTCUTS.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-1">
                    <span>{item.label}</span>
                    <span className="text-muted">{item.keys.replace("Mod", mod)}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {section === "Repositories" ? (
              recents.length === 0 ? (
                <div className="text-muted">No recent repositories.</div>
              ) : (
                recents.map((item) => (
                  <div key={item.path} className="flex items-start justify-between gap-2 py-1">
                    <div className="min-w-0">
                      <div className="truncate">{item.name}</div>
                      <div className="truncate font-mono text-[11px] text-muted">{item.path}</div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        setRecents(await gitApi.removeRecent(item.path));
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                ))
              )
            ) : null}
            {section === "Diff" ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Context lines</Label>
                  <Input
                    type="number"
                    min={0}
                    max={12}
                    value={settings.diffContext}
                    onChange={(event) =>
                      setSettings({ ...settings, diffContext: Number(event.target.value) || 3 })
                    }
                    onBlur={() => void persistSettings()}
                  />
                </div>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={diffSideBySide}
                    onCheckedChange={(value) => setDiffSideBySide(value === true)}
                  />
                  Side-by-side diffs
                </label>
              </div>
            ) : null}
            {section === "Notifications" ? (
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={settings.notifications}
                  onCheckedChange={(value) => void persistSettings({ ...settings, notifications: value === true })}
                />
                Show toasts for Git operations
              </label>
            ) : null}
            {section === "Advanced" ? (
              <>
                <div className="text-muted">
                  Packaging targets: Windows NSIS, Fedora RPM, and AppImage. Auto-update checks GitHub Releases when a channel is published.
                </div>
                <Button
                  onClick={async () => {
                    setUpdateMessage("Checking for updates…");
                    try {
                      const { check } = await import("@tauri-apps/plugin-updater");
                      const update = await check();
                      if (!update) {
                        setUpdateMessage("You are on the latest version.");
                        return;
                      }
                      setUpdateMessage(`Version ${update.version} is available. Downloading…`);
                      await update.downloadAndInstall();
                      const { relaunch } = await import("@tauri-apps/plugin-process");
                      await relaunch();
                    } catch {
                      setUpdateMessage("No update is available yet. Publish a GitHub Release to enable auto-update.");
                    }
                  }}
                >
                  Check for updates
                </Button>
                {updateMessage ? <div className="text-muted">{updateMessage}</div> : null}
              </>
            ) : null}
          </div>
        </div>
        <DialogFooter className="px-4 pb-4">
          <Button variant="ghost" onClick={closeDialog}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
