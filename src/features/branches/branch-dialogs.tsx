import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { gitApi } from "@/lib/git";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import type { CommitSummary } from "@/types/git";

export function CreateBranchDialog() {
  const open = useDialogStore((s) => s.dialog === "createBranch");
  const payload = useDialogStore((s) => s.payload);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const { createBranch } = useWorkspace();
  const [name, setName] = useState("");
  const [checkout, setCheckout] = useState(true);

  async function onCreate() {
    if (!name.trim()) return;
    await createBranch(name.trim(), checkout, payload.startPoint);
    setName("");
    closeDialog();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Branch</DialogTitle>
          <DialogDescription>
            {payload.startPoint ? `From ${payload.startPoint.slice(0, 12)}` : "From the current HEAD"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="branch-name">Branch name</Label>
            <Input
              id="branch-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="feature/authentication"
              autoFocus
              onKeyDown={(event) => event.key === "Enter" && void onCreate()}
            />
          </div>
          <label className="flex items-center gap-2 text-[12.5px]">
            <Checkbox checked={checkout} onCheckedChange={(value) => setCheckout(value === true)} />
            Checkout branch
          </label>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={!name.trim()} onClick={() => void onCreate()}>
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RenameBranchDialog() {
  const open = useDialogStore((s) => s.dialog === "renameBranch");
  const payload = useDialogStore((s) => s.payload);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const { renameBranch } = useWorkspace();
  const [name, setName] = useState("");

  async function onRename() {
    if (!name.trim() || !payload.name) return;
    await renameBranch(payload.name, name.trim());
    setName("");
    closeDialog();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next && payload.name) setName(payload.name);
        if (!next) closeDialog();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename Branch</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="rename-branch">Branch name</Label>
          <Input id="rename-branch" value={name} onChange={(event) => setName(event.target.value)} autoFocus />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={!name.trim()} onClick={() => void onRename()}>
            Rename
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function MergeBranchDialog() {
  const open = useDialogStore((s) => s.dialog === "merge");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const status = useAppStore((s) => s.status);
  const { mergeBranch } = useWorkspace();
  const [name, setName] = useState("");

  const branches = [
    ...(status?.localBranches ?? []),
    ...(status?.remoteBranches ?? []),
  ].filter((branch) => branch && branch !== status?.branch);

  async function onMerge() {
    if (!name.trim()) return;
    const target = name.trim();
    setName("");
    closeDialog();
    await mergeBranch(target);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setName("");
        if (!next) closeDialog();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Merge into current branch</DialogTitle>
          <DialogDescription>
            Merge another branch into {status?.branch ?? "HEAD"}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="merge-branch">Branch</Label>
          <Input
            id="merge-branch"
            value={name}
            onChange={(event) => setName(event.target.value)}
            list="merge-branches"
            placeholder="feature/authentication"
            autoFocus
            onKeyDown={(event) => event.key === "Enter" && void onMerge()}
          />
          <datalist id="merge-branches">
            {branches.map((branch) => (
              <option key={branch} value={branch} />
            ))}
          </datalist>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={!name.trim()} onClick={() => void onMerge()}>
            Merge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CompareBranchesDialog() {
  const open = useDialogStore((s) => s.dialog === "compare");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const status = useAppStore((s) => s.status);
  const repo = useAppStore((s) => s.repository);
  const [from, setFrom] = useState(status?.branch ?? "main");
  const [to, setTo] = useState(status?.upstream ?? "");
  const [commits, setCommits] = useState<CommitSummary[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function onCompare() {
    if (!repo || !from || !to) return;
    setBusy(true);
    try {
      setCommits(await gitApi.compareBranches(repo.path, from, to));
    } finally {
      setBusy(false);
    }
  }

  const branches = [...(status?.localBranches ?? []), ...(status?.remoteBranches ?? [])];

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent className="max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Compare Branches</DialogTitle>
          <DialogDescription>Commits in the second branch that are not in the first.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label>From</Label>
            <Input value={from} onChange={(event) => setFrom(event.target.value)} list="branch-from" />
            <datalist id="branch-from">
              {branches.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <div className="space-y-1.5">
            <Label>To</Label>
            <Input value={to} onChange={(event) => setTo(event.target.value)} list="branch-to" />
            <datalist id="branch-to">
              {branches.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        </div>
        <div className="max-h-48 overflow-auto border-t border-border pt-2">
          {commits === null ? (
            <div className="text-[12.5px] text-muted">Choose two branches, then compare.</div>
          ) : commits.length === 0 ? (
            <div className="text-[12.5px] text-muted">No unique commits.</div>
          ) : (
            commits.map((commit) => (
              <div key={commit.sha} className="py-1 text-[12.5px]">
                <span className="sha mr-2 font-mono text-[11px] text-muted">{commit.shortSha}</span>
                {commit.subject}
              </div>
            ))
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Close
          </Button>
          <Button variant="accent" disabled={busy || !from || !to} onClick={() => void onCompare()}>
            {busy ? "Comparing…" : "Compare"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CreateTagDialog() {
  const open = useDialogStore((s) => s.dialog === "createTag");
  const payload = useDialogStore((s) => s.payload);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const { createTag } = useWorkspace();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  async function onCreate() {
    if (!name.trim()) return;
    await createTag(name.trim(), payload.sha, message.trim() || undefined);
    setName("");
    setMessage("");
    closeDialog();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Tag</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="tag-name">Tag name</Label>
            <Input id="tag-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="v1.0.0" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tag-message">Message</Label>
            <Input id="tag-message" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Optional" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={!name.trim()} onClick={() => void onCreate()}>
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
