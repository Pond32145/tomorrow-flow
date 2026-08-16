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
import { gitApi } from "@/lib/git";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import type { RemoteInfo } from "@/types/git";

export function RemotesDialog() {
  const open = useDialogStore((s) => s.dialog === "remotes");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const repo = useAppStore((s) => s.repository);
  const [remotes, setRemotes] = useState<RemoteInfo[]>([]);
  const [name, setName] = useState("origin");
  const [url, setUrl] = useState("");

  async function refresh() {
    if (!repo) return;
    setRemotes(await gitApi.listRemotes(repo.path));
  }

  useEffect(() => {
    if (open) void refresh();
  }, [open, repo?.path]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remotes</DialogTitle>
        </DialogHeader>
        <div className="max-h-40 overflow-auto">
          {remotes.length === 0 ? (
            <div className="text-[12.5px] text-muted">No remotes configured.</div>
          ) : (
            remotes.map((remote) => (
              <div key={remote.name} className="flex items-center gap-2 py-1 text-[12.5px]">
                <div className="min-w-0 flex-1">
                  <div>{remote.name}</div>
                  <div className="truncate font-mono text-[11px] text-muted">{remote.fetchUrl}</div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    if (!repo) return;
                    setRemotes(await gitApi.removeRemote(repo.path, remote.name));
                  }}
                >
                  Remove
                </Button>
              </div>
            ))
          )}
        </div>
        <div className="space-y-2 border-t border-border pt-3">
          <Label>Add remote</Label>
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="origin" />
          <Input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="git@host:org/repo.git" />
          <Button
            variant="accent"
            disabled={!name.trim() || !url.trim() || !repo}
            onClick={async () => {
              if (!repo) return;
              setRemotes(await gitApi.addRemote(repo.path, name.trim(), url.trim()));
              setUrl("");
            }}
          >
            Add
          </Button>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
