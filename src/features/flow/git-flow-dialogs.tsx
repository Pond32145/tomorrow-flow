import { useEffect, useMemo, useState } from "react";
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
import {
  DEFAULT_GIT_FLOW,
  flowKindLabel,
  gitFlowOf,
  type GitFlowKind,
} from "@/lib/git-flow";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import type { GitFlowConfig } from "@/types/git";

const selectClass =
  "flex h-8 w-full rounded-md border border-border bg-background px-2.5 text-[13px] text-foreground outline-none";

function asKind(value: string | undefined): GitFlowKind {
  if (value === "release" || value === "hotfix") return value;
  return "feature";
}

export function GitFlowInitDialog() {
  const open = useDialogStore((s) => s.dialog === "gitFlowInit");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const status = useAppStore((s) => s.status);
  const { initGitFlow } = useWorkspace();
  const [config, setConfig] = useState<GitFlowConfig>(DEFAULT_GIT_FLOW);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const current = gitFlowOf(status);
    const locals = status?.localBranches ?? [];
    const production =
      locals.includes(current.production)
        ? current.production
        : locals.includes("main")
          ? "main"
          : locals.includes("master")
            ? "master"
            : status?.branch ?? current.production;
    setConfig({ ...current, production });
  }, [open, status]);

  async function onInit() {
    setBusy(true);
    try {
      const ok = await initGitFlow(config);
      if (ok) closeDialog();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Initialize Git Flow</DialogTitle>
          <DialogDescription>
            Sets production and develop branches, then uses feature/release/hotfix prefixes for new work.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <Field
            label="Production"
            value={config.production}
            onChange={(production) => setConfig((prev) => ({ ...prev, production }))}
          />
          <Field
            label="Develop"
            value={config.develop}
            onChange={(develop) => setConfig((prev) => ({ ...prev, develop }))}
          />
          <Field
            label="Feature prefix"
            value={config.featurePrefix}
            onChange={(featurePrefix) => setConfig((prev) => ({ ...prev, featurePrefix }))}
          />
          <Field
            label="Release prefix"
            value={config.releasePrefix}
            onChange={(releasePrefix) => setConfig((prev) => ({ ...prev, releasePrefix }))}
          />
          <Field
            label="Hotfix prefix"
            value={config.hotfixPrefix}
            onChange={(hotfixPrefix) => setConfig((prev) => ({ ...prev, hotfixPrefix }))}
          />
          <Field
            label="Version tag prefix"
            value={config.versionTagPrefix}
            onChange={(versionTagPrefix) => setConfig((prev) => ({ ...prev, versionTagPrefix }))}
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={busy} onClick={() => void onInit()}>
            {busy ? "Initializing…" : "Initialize"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function GitFlowStartDialog() {
  const open = useDialogStore((s) => s.dialog === "gitFlowStart");
  const payload = useDialogStore((s) => s.payload);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const status = useAppStore((s) => s.status);
  const { startGitFlow } = useWorkspace();
  const [kind, setKind] = useState<GitFlowKind>("feature");
  const [name, setName] = useState("");
  const [startFrom, setStartFrom] = useState("");
  const [busy, setBusy] = useState(false);
  const flow = gitFlowOf(status);
  const prefix =
    kind === "feature" ? flow.featurePrefix : kind === "release" ? flow.releasePrefix : flow.hotfixPrefix;
  const defaultBase = kind === "hotfix" ? flow.production : flow.develop;
  const branches = useMemo(() => {
    const names = [...(status?.localBranches ?? []), ...(status?.remoteBranches ?? [])];
    if (defaultBase && !names.includes(defaultBase)) names.unshift(defaultBase);
    return [...new Set(names)];
  }, [defaultBase, status?.localBranches, status?.remoteBranches]);

  useEffect(() => {
    if (!open) return;
    const nextKind = asKind(payload.kind);
    setKind(nextKind);
    setName("");
    setStartFrom(nextKind === "hotfix" ? gitFlowOf(status).production : gitFlowOf(status).develop);
  }, [open, payload.kind, status]);

  async function onStart() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const ok = await startGitFlow(kind, name.trim(), startFrom.trim() || defaultBase);
      if (ok) closeDialog();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start {flowKindLabel(kind)}</DialogTitle>
          <DialogDescription>
            Creates {prefix}
            {name.trim() || "name"} from {startFrom || defaultBase}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="flow-kind">Type</Label>
            <select
              id="flow-kind"
              className={selectClass}
              value={kind}
              onChange={(event) => {
                const next = asKind(event.target.value);
                setKind(next);
                setStartFrom(next === "hotfix" ? flow.production : flow.develop);
              }}
            >
              <option value="feature">Feature</option>
              <option value="release">Release</option>
              <option value="hotfix">Hotfix</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="flow-from">Start from</Label>
            <select
              id="flow-from"
              className={selectClass}
              value={startFrom}
              onChange={(event) => setStartFrom(event.target.value)}
            >
              {branches.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                  {branch === defaultBase ? " · Git Flow default" : ""}
                </option>
              ))}
            </select>
            <p className="text-[11.5px] text-muted">
              {kind === "hotfix"
                ? `Hotfixes start from production (${flow.production}).`
                : `${flowKindLabel(kind)}s start from develop (${flow.develop}).`}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="flow-name">{flowKindLabel(kind)} name</Label>
            <Input
              id="flow-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={kind === "feature" ? "authentication" : "1.2.0"}
              autoFocus
              onKeyDown={(event) => event.key === "Enter" && void onStart()}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={busy || !name.trim() || !startFrom} onClick={() => void onStart()}>
            {busy ? "Starting…" : `Start from ${startFrom || defaultBase}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function GitFlowFinishDialog() {
  const open = useDialogStore((s) => s.dialog === "gitFlowFinish");
  const payload = useDialogStore((s) => s.payload);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const status = useAppStore((s) => s.status);
  const { finishGitFlow } = useWorkspace();
  const flow = gitFlowOf(status);
  const kind = asKind(payload.kind);
  const name = payload.name || status?.branch || "";
  const [deleteBranch, setDeleteBranch] = useState(true);
  const [push, setPush] = useState(false);
  const [tag, setTag] = useState(kind !== "feature");
  const [busy, setBusy] = useState(false);
  const needsTag = kind !== "feature";
  const mergeTargets = useMemo(() => {
    if (kind === "feature") return flow.develop;
    return `${flow.production} and ${flow.develop}`;
  }, [flow.develop, flow.production, kind]);

  useEffect(() => {
    if (!open) return;
    setDeleteBranch(true);
    setPush(false);
    setTag(asKind(payload.kind) !== "feature");
  }, [open, payload.kind]);

  async function onFinish() {
    setBusy(true);
    try {
      const ok = await finishGitFlow(kind, name, deleteBranch, push, needsTag && tag);
      if (ok) closeDialog();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Finish {flowKindLabel(kind)}</DialogTitle>
          <DialogDescription>
            Merges {name} into {mergeTargets}
            {needsTag ? ", then tags the production branch" : ""}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-[12.5px]">
            <Checkbox checked={deleteBranch} onCheckedChange={(value) => setDeleteBranch(value === true)} />
            Delete local branch after merge
          </label>
          <label className="flex items-center gap-2 text-[12.5px]">
            <Checkbox checked={push} onCheckedChange={(value) => setPush(value === true)} />
            Push merged branches
          </label>
          {needsTag ? (
            <label className="flex items-center gap-2 text-[12.5px]">
              <Checkbox checked={tag} onCheckedChange={(value) => setTag(value === true)} />
              Create version tag
            </label>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={closeDialog}>
            Cancel
          </Button>
          <Button variant="accent" disabled={busy || !name} onClick={() => void onFinish()}>
            {busy ? "Finishing…" : "Finish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
