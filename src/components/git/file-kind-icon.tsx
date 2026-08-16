import { File, Folder, FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";

const KINDS: Record<string, { label: string; className: string }> = {
  ts: { label: "TS", className: "bg-accent text-accent-foreground" },
  tsx: { label: "TX", className: "bg-accent text-accent-foreground" },
  js: { label: "JS", className: "bg-warning text-background" },
  jsx: { label: "JX", className: "bg-warning text-background" },
  mjs: { label: "JS", className: "bg-warning text-background" },
  cjs: { label: "JS", className: "bg-warning text-background" },
  json: { label: "{}", className: "bg-muted text-background" },
  css: { label: "C", className: "bg-accent text-accent-foreground" },
  scss: { label: "S", className: "bg-danger text-white" },
  html: { label: "H", className: "bg-danger text-white" },
  md: { label: "MD", className: "bg-muted text-background" },
  mdx: { label: "MD", className: "bg-muted text-background" },
  rs: { label: "RS", className: "bg-danger text-white" },
  py: { label: "PY", className: "bg-success text-background" },
  go: { label: "GO", className: "bg-accent text-accent-foreground" },
  toml: { label: "T", className: "bg-muted text-background" },
  yml: { label: "Y", className: "bg-muted text-background" },
  yaml: { label: "Y", className: "bg-muted text-background" },
  svg: { label: "S", className: "bg-success text-background" },
  vue: { label: "V", className: "bg-success text-background" },
  svelte: { label: "S", className: "bg-danger text-white" },
};

export function FileKindIcon({ path }: { path: string }) {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const kind = path.includes(".") ? KINDS[ext] : undefined;
  if (!kind) {
    return <File className="size-3.5 shrink-0 text-muted" />;
  }
  return (
    <span
      className={cn(
        "inline-flex h-3.5 min-w-3.5 shrink-0 items-center justify-center rounded-[3px] px-0.5 text-[8px] font-bold leading-none",
        kind.className,
      )}
    >
      {kind.label}
    </span>
  );
}

export function FolderKindIcon({ open }: { open: boolean }) {
  const Icon = open ? FolderOpen : Folder;
  return <Icon className="size-3.5 shrink-0 fill-[rgb(224_184_92_/_0.28)] text-warning" />;
}
