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
import { useWorkspace } from "@/hooks/use-workspace";
import { gitApi } from "@/lib/git";
import { formatRelativeTime } from "@/lib/format";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import type { StashEntry } from "@/types/git";

export function StashDialog() {
  const open = useDialogStore((s) => s.dialog === "stash");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const repo = useAppStore((s) => s.repository);
  const { stashSave, stashApply, stashPop, stashDrop } = useWorkspace();
  const [message, setMessage] = useState("");
  const [entries, setEntries] = useState<StashEntry[]>([]);

  async function refresh() {
    if (!repo) return;
    setEntries(await gitApi.stashList(repo.path));
  }

  useEffect(() => {
    if (open) void refresh();
  }, [open, repo?.path]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Stash</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Message</Label>
            <div className="flex gap-2">
              <Input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="WIP" />
              <Button
                variant="accent"
                onClick={async () => {
                  await stashSave(message);
                  setMessage("");
                  await refresh();
                }}
              >
                Stash
              </Button>
            </div>
          </div>
          <div className="max-h-56 overflow-auto border-t border-border pt-2">
            {entries.length === 0 ? (
              <div className="text-[12.5px] text-muted">No stash entries.</div>
            ) : (
              entries.map((entry) => (
                <div key={entry.selector} className="flex items-center gap-2 py-1.5 text-[12.5px]">
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{entry.message}</div>
                    <div className="text-[11px] text-muted">
                      {entry.selector} · {formatRelativeTime(entry.timestamp)}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => void stashApply(entry.selector).then(refresh)}>
                    Apply
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void stashPop(entry.selector).then(refresh)}>
                    Pop
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void stashDrop(entry.selector).then(refresh)}>
                    Drop
                  </Button>
                </div>
              ))
            )}
          </div>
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
