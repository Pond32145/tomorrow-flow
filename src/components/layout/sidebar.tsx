import {
  Archive,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  FileDiff,
  GitBranch,
  GitCommitHorizontal,
  Laptop,
  Search,
  Star,
  Tag,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Input } from "@/components/ui/input";
import { FlowBadge } from "@/components/git/flow-badge";
import { handleFocusableListKey } from "@/hooks/use-command-list";
import { cn } from "@/lib/utils";
import {
  flowKindForBranch,
  flowKindLabel,
  flowRoleForBranch,
  flowRoleLabel,
  gitFlowOf,
  groupLocalBranches,
  groupRemoteBranches,
  localNameFromRemote,
  openGitFlowDialog,
  stripFlowPrefix,
} from "@/lib/git-flow";
import { useWorkspace } from "@/hooks/use-workspace";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";

const EMPTY_STARRED: string[] = [];

function Group({
  title,
  hint,
  count,
  icon,
  nested = false,
  defaultOpen = true,
  children,
}: {
  title: string;
  hint?: string;
  count?: number;
  icon?: ReactNode;
  nested?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={nested ? "mt-0.5" : "mt-1.5 border-t border-border/70 pt-1.5"}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "flex w-full items-center gap-1.5 py-1 pr-2 text-left hover:text-foreground",
          nested ? "pl-4 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted" : "px-2 text-[12px] font-medium text-foreground/90",
        )}
      >
        {open ? <ChevronDown className="size-3 shrink-0" /> : <ChevronRight className="size-3 shrink-0" />}
        {icon}
        <span className="truncate">{title}</span>
        {hint ? <span className="truncate text-[10.5px] font-normal text-muted">{hint}</span> : null}
        {typeof count === "number" ? <span className="ml-auto text-[10.5px] font-normal text-muted">{count}</span> : null}
      </button>
      {open ? children : null}
    </div>
  );
}

function NavRow({
  icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  count?: number;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-list-item
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 px-3 py-1 text-left text-[12.5px] hover:bg-hover",
        active ? "bg-selected text-foreground" : "text-foreground/80",
      )}
    >
      {icon}
      <span className="truncate">{label}</span>
      {typeof count === "number" ? <span className="ml-auto text-[11px]">{count}</span> : null}
    </button>
  );
}

function BranchRow({
  name,
  label,
  current,
  remote,
  depth = 1,
}: {
  name: string;
  label?: string;
  current?: boolean;
  remote?: boolean;
  depth?: number;
}) {
  const { checkoutBranch, trackBranch, deleteBranch, deleteRemoteBranch, mergeBranch, rebaseOnto, copyText } =
    useWorkspace();
  const openDialog = useDialogStore((s) => s.openDialog);
  const repoPath = useAppStore((s) => s.repository?.path);
  const status = useAppStore((s) => s.status);
  const starred = useAppStore((s) => (repoPath ? s.starred?.[repoPath] : undefined) ?? EMPTY_STARRED);
  const toggleStar = useAppStore((s) => s.toggleStar);
  const isStarred = Boolean(repoPath && starred.includes(name));
  const localName = remote ? localNameFromRemote(name) : name;
  const tracked = Boolean(remote && status?.localBranches.includes(localName));
  const flow = gitFlowOf(status);
  const flowKind = !remote && flow.initialized ? flowKindForBranch(name, flow) : null;
  const role = !remote && flow.initialized ? flowRoleForBranch(localName, flow) : null;
  const trunkLabel = role === "production" || role === "develop" ? flowRoleLabel(role) : null;
  const upstream = !remote && status?.branch === name ? status.upstream : null;

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          data-list-item
          onDoubleClick={() => void checkoutBranch(name)}
          className={cn(
            "flex w-full items-center gap-2 py-0.5 pr-3 text-left text-[12.5px] hover:bg-hover",
            depth === 1 && "pl-5",
            depth === 2 && "pl-7",
            depth >= 3 && "pl-9",
            current ? "text-foreground" : tracked ? "text-muted" : "text-foreground/80",
          )}
        >
          {current ? (
            <Check className="size-3 shrink-0 text-accent" />
          ) : remote ? (
            <GitBranch className="size-3 shrink-0 text-muted" />
          ) : (
            <GitBranch className="size-3 shrink-0 text-muted" />
          )}
          <span className={cn("min-w-0 truncate", current && "font-medium")}>{label ?? name}</span>
          {trunkLabel && role ? (
            <FlowBadge role={role}>{trunkLabel}</FlowBadge>
          ) : null}
          {tracked ? (
            <span className="ml-auto shrink-0 text-[10.5px] text-muted">on this computer</span>
          ) : null}
          {upstream && !tracked ? (
            <span className="ml-auto min-w-0 truncate text-[10.5px] text-muted" title={upstream}>
              {upstream}
            </span>
          ) : null}
          {isStarred ? <Star className={cn("size-3 shrink-0 fill-warning text-warning", tracked || upstream ? "" : "ml-auto")} /> : null}
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => void checkoutBranch(name)}>
          {remote ? "Checkout and Track" : "Checkout"}
        </ContextMenuItem>
        {remote ? (
          <ContextMenuItem disabled={tracked} onSelect={() => void trackBranch(name)}>
            {tracked ? `Already on this computer as ${localName}` : `Copy to this computer as ${localName}`}
          </ContextMenuItem>
        ) : null}
        {repoPath ? (
          <ContextMenuItem onSelect={() => toggleStar(repoPath, name)}>
            {isStarred ? "Unstar" : "Star"}
          </ContextMenuItem>
        ) : null}
        <ContextMenuItem onSelect={() => openDialog("createBranch", { startPoint: name })}>
          Create Branch
        </ContextMenuItem>
        {flowKind ? (
          <ContextMenuItem onSelect={() => openGitFlowDialog("finish", flowKind, name)}>
            Finish {flowKindLabel(flowKind)}
          </ContextMenuItem>
        ) : null}
        {!remote ? (
          <ContextMenuItem onSelect={() => openDialog("renameBranch", { name })}>Rename</ContextMenuItem>
        ) : null}
        <ContextMenuItem onSelect={() => void mergeBranch(name)}>Merge into current</ContextMenuItem>
        <ContextMenuItem onSelect={() => void rebaseOnto(name)}>Rebase onto</ContextMenuItem>
        <ContextMenuItem onSelect={() => void copyText(name, "Branch name copied")}>Copy Name</ContextMenuItem>
        {!remote && !current ? (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem danger onSelect={() => void deleteBranch(name)}>
              Delete
            </ContextMenuItem>
          </>
        ) : null}
        {remote ? (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem danger onSelect={() => void deleteRemoteBranch(name)}>
              Delete on remote
            </ContextMenuItem>
          </>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  );
}

function TagRow({ name }: { name: string }) {
  const { checkoutBranch, deleteTag, copyText } = useWorkspace();
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          data-list-item
          onClick={() => void checkoutBranch(name)}
          className="flex w-full items-center gap-2 py-0.5 pl-5 pr-3 text-left text-[12.5px] text-foreground/80 hover:bg-hover"
        >
          <Tag className="size-3" />
          <span className="truncate">{name}</span>
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => void checkoutBranch(name)}>Checkout</ContextMenuItem>
        <ContextMenuItem onSelect={() => void copyText(name, "Tag name copied")}>Copy Name</ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem danger onSelect={() => void deleteTag(name)}>
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function NestedBranches({
  title,
  names,
  current,
  flow,
  remote = false,
  depth = 2,
}: {
  title: string;
  names: string[];
  current?: string | null;
  flow: ReturnType<typeof gitFlowOf>;
  remote?: boolean;
  depth?: number;
}) {
  if (names.length === 0) return null;
  return (
    <Group title={title} count={names.length} nested>
      {names.map((name) => (
        <BranchRow
          key={name}
          name={name}
          label={stripFlowPrefix(remote ? localNameFromRemote(name) : name, flow)}
          current={!remote && name === current}
          remote={remote}
          depth={depth}
        />
      ))}
    </Group>
  );
}

function FlowBranchList({
  names,
  current,
  flow,
  remote = false,
  depth = 1,
}: {
  names: string[];
  current?: string | null;
  flow: ReturnType<typeof gitFlowOf>;
  remote?: boolean;
  depth?: number;
}) {
  if (!flow.initialized) {
    return (
      <>
        {names.map((name) => (
          <BranchRow
            key={name}
            name={name}
            label={remote ? localNameFromRemote(name) : name}
            current={!remote && name === current}
            remote={remote}
            depth={depth}
          />
        ))}
      </>
    );
  }

  const grouped = groupLocalBranches(
    remote ? names.map(localNameFromRemote) : names,
    flow,
  );
  const refFor = (short: string) =>
    remote ? (names.find((name) => localNameFromRemote(name) === short) ?? short) : short;

  return (
    <>
      {grouped.other.map((short) => (
        <BranchRow
          key={refFor(short)}
          name={refFor(short)}
          label={short}
          current={!remote && short === current}
          remote={remote}
          depth={depth}
        />
      ))}
      <NestedBranches
        title="Features"
        names={grouped.features.map(refFor)}
        current={current}
        flow={flow}
        remote={remote}
        depth={depth + 1}
      />
      <NestedBranches
        title="Releases"
        names={grouped.releases.map(refFor)}
        current={current}
        flow={flow}
        remote={remote}
        depth={depth + 1}
      />
      <NestedBranches
        title="Hotfixes"
        names={grouped.hotfixes.map(refFor)}
        current={current}
        flow={flow}
        remote={remote}
        depth={depth + 1}
      />
    </>
  );
}

export function Sidebar() {
  const repository = useAppStore((s) => s.repository);
  const status = useAppStore((s) => s.status);
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const stashes = useAppStore((s) => s.stashes);
  const repoPath = useAppStore((s) => s.repository?.path);
  const starred = useAppStore((s) => (repoPath ? s.starred?.[repoPath] : undefined) ?? EMPTY_STARRED);
  const { stashApply, stashPop, stashDrop } = useWorkspace();
  const openDialog = useDialogStore((s) => s.openDialog);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const node = root;
    function onKeyDown(event: KeyboardEvent) {
      if (!node.contains(event.target as Node)) return;
      handleFocusableListKey(event, node);
    }
    node.addEventListener("keydown", onKeyDown);
    return () => node.removeEventListener("keydown", onKeyDown);
  }, []);

  const dirtyCount =
    (status?.staged.length ?? 0) +
    (status?.unstaged.length ?? 0) +
    (status?.untracked.length ?? 0) +
    (status?.conflicts?.length ?? 0);
  const lowered = query.trim().toLowerCase();
  const localBranches = useMemo(
    () => (status?.localBranches ?? []).filter((name) => !lowered || name.toLowerCase().includes(lowered)),
    [lowered, status?.localBranches],
  );
  const flow = gitFlowOf(status);
  const remoteGroups = useMemo(
    () =>
      groupRemoteBranches(
        (status?.remoteBranches ?? []).filter((name) => !lowered || name.toLowerCase().includes(lowered)),
      ),
    [lowered, status?.remoteBranches],
  );
  const remoteCount = remoteGroups.reduce((sum, group) => sum + group.branches.length, 0);
  const localCount = localBranches.length;
  const tags = useMemo(
    () => (status?.tags ?? []).filter((name) => !lowered || name.toLowerCase().includes(lowered)),
    [lowered, status?.tags],
  );

  return (
    <aside ref={rootRef} className="flex h-full flex-col bg-sidebar" tabIndex={-1}>
      <div className="flex h-10 items-center gap-2 border-b border-border px-3" title={repository?.path}>
        <GitBranch className="size-3.5 shrink-0 text-muted" />
        <span className="truncate text-[12.5px] font-medium">
          {status?.isDetached ? "Detached HEAD" : (status?.branch ?? "No branch")}
        </span>
      </div>
      <div className="flex-1 overflow-auto">
        <div className="py-1">
          <NavRow
            icon={<FileDiff className="size-3.5" />}
            label="Changes"
            count={dirtyCount || undefined}
            active={view === "changes"}
            onClick={() => setView("changes")}
          />
          <NavRow
            icon={<GitCommitHorizontal className="size-3.5" />}
            label="All Commits"
            active={view === "history"}
            onClick={() => setView("history")}
          />
        </div>
        <div className="px-2 py-1">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1.5 size-3 text-muted" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter"
              className="h-7 pl-7"
            />
          </div>
        </div>
        {starred.length > 0 ? (
          <Group title="Starred" count={starred.length} icon={<Star className="size-3 text-warning" />}>
            {starred.map((name) => (
              <BranchRow key={`star-${name}`} name={name} current={name === status?.branch} />
            ))}
          </Group>
        ) : null}
        <Group
          title="Local"
          hint="this computer"
          count={localCount}
          icon={<Laptop className="size-3.5 text-accent" />}
        >
          {localCount === 0 ? (
            <div className="px-5 py-1 text-[12px] text-muted">No local branches. Copy one from Remote first.</div>
          ) : (
            <FlowBranchList names={localBranches} current={status?.branch} flow={flow} />
          )}
        </Group>
        <Group
          title="Remote"
          hint={remoteGroups.length === 1 ? remoteGroups[0].remote : "on git"}
          count={remoteCount}
          icon={<Cloud className="size-3.5 text-muted" />}
          defaultOpen={localCount === 0}
        >
          {remoteCount === 0 ? (
            <div className="px-5 py-1 text-[12px] text-muted">Fetch to see branches on the remote.</div>
          ) : remoteGroups.length === 1 ? (
            <FlowBranchList
              names={remoteGroups[0].branches.map((branch) => branch.ref)}
              flow={flow}
              remote
              depth={1}
            />
          ) : (
            remoteGroups.map((group) => (
              <Group key={group.remote} title={group.remote} count={group.branches.length} nested>
                <FlowBranchList
                  names={group.branches.map((branch) => branch.ref)}
                  flow={flow}
                  remote
                  depth={2}
                />
              </Group>
            ))
          )}
        </Group>
        <Group title="Tags" count={tags.length} icon={<Tag className="size-3.5 text-muted" />} defaultOpen={false}>
          {tags.length === 0 ? (
            <div className="px-5 py-1 text-[12px] text-muted">No tags</div>
          ) : (
            tags.map((name) => <TagRow key={name} name={name} />)
          )}
        </Group>
        <Group title="Stashes" count={stashes.length} icon={<Archive className="size-3.5 text-muted" />} defaultOpen={false}>
          {stashes.length === 0 ? (
            <div className="px-5 py-1 text-[12px] text-muted">No stash entries</div>
          ) : (
            stashes.map((entry) => (
              <ContextMenu key={entry.selector}>
                <ContextMenuTrigger asChild>
                  <button
                    type="button"
                    data-list-item
                    onClick={() => openDialog("stash")}
                    className="flex w-full items-center gap-2 py-0.5 pl-5 pr-3 text-left text-[12.5px] text-foreground/80 hover:bg-hover"
                  >
                    <Archive className="size-3" />
                    <span className="truncate">{entry.message}</span>
                  </button>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <ContextMenuItem onSelect={() => void stashApply(entry.selector)}>Apply</ContextMenuItem>
                  <ContextMenuItem onSelect={() => void stashPop(entry.selector)}>Pop</ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem danger onSelect={() => void stashDrop(entry.selector)}>
                    Drop
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenu>
            ))
          )}
        </Group>
      </div>
    </aside>
  );
}
