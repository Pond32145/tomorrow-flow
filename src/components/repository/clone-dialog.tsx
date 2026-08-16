import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWorkspace } from "@/hooks/use-workspace";
import { useDialogStore } from "@/stores/dialog-store";

export function CloneDialog() {
  const open = useDialogStore((s) => s.dialog === "clone");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const { cloneRepository } = useWorkspace();
  const [url, setUrl] = useState("");
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);

  async function chooseDestination() {
    const selected = await openDialog({
      directory: true,
      multiple: false,
      title: "Clone destination",
    });
    if (typeof selected === "string") {
      setDestination(selected);
    }
  }

  async function onClone() {
    if (!url.trim() || !destination) {
      return;
    }
    setBusy(true);
    try {
      await cloneRepository(url.trim(), destination);
      closeDialog();
      setUrl("");
      setDestination("");
    } catch {
      // surfaced by workspace error handling
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clone Repository</DialogTitle>
          <DialogDescription>Clone a remote repository into a local folder.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="clone-url">Remote URL</Label>
            <Input
              id="clone-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://github.com/org/repo.git"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="clone-dest">Destination</Label>
            <div className="flex gap-2">
              <Input
                id="clone-dest"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                placeholder="Choose a folder"
              />
              <Button type="button" onClick={() => void chooseDestination()}>
                Browse
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={busy || !url.trim() || !destination} onClick={() => void onClone()}>
            {busy ? "Cloning…" : "Clone"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
