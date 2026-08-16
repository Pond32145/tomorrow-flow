import type { FileChange, FileSource } from "@/types/git";

export type ChangeEntry = FileChange & {
  source: FileSource;
  conflict?: boolean;
};

export type ChangeDirNode = {
  kind: "dir";
  name: string;
  path: string;
  children: ChangeTreeNode[];
};

export type ChangeFileNode = {
  kind: "file";
  name: string;
  path: string;
  file: ChangeEntry;
};

export type ChangeTreeNode = ChangeDirNode | ChangeFileNode;

type MutableDir = {
  name: string;
  path: string;
  dirs: Map<string, MutableDir>;
  files: Map<string, ChangeEntry>;
};

function splitPath(path: string): string[] {
  return path.split(/[\\/]/).filter(Boolean);
}

function toNodes(dir: MutableDir): ChangeTreeNode[] {
  const dirs = [...dir.dirs.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const files = [...dir.files.values()].sort((a, b) => {
    const left = a.path.split(/[\\/]/).pop() ?? a.path;
    const right = b.path.split(/[\\/]/).pop() ?? b.path;
    return left.localeCompare(right, undefined, { sensitivity: "base" });
  });

  return [
    ...dirs.map((child) => ({
      kind: "dir" as const,
      name: child.name,
      path: child.path,
      children: toNodes(child),
    })),
    ...files.map((file) => ({
      kind: "file" as const,
      name: file.path.split(/[\\/]/).pop() || file.path,
      path: file.path,
      file,
    })),
  ];
}

export function buildChangeTree(files: ChangeEntry[]): ChangeTreeNode[] {
  const root: MutableDir = { name: "", path: "", dirs: new Map(), files: new Map() };

  for (const file of files) {
    const parts = splitPath(file.path);
    if (parts.length === 0) {
      continue;
    }

    let current = root;
    for (let index = 0; index < parts.length - 1; index += 1) {
      const name = parts[index];
      const path = current.path ? `${current.path}/${name}` : name;
      let next = current.dirs.get(name);
      if (!next) {
        next = { name, path, dirs: new Map(), files: new Map() };
        current.dirs.set(name, next);
      }
      current = next;
    }

    current.files.set(parts[parts.length - 1], file);
  }

  return toNodes(root);
}

export function collectTreeFiles(node: ChangeTreeNode): ChangeEntry[] {
  if (node.kind === "file") {
    return [node.file];
  }
  return node.children.flatMap(collectTreeFiles);
}

export function filterChangeEntries(files: ChangeEntry[], query: string): ChangeEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return files;
  }
  return files.filter((file) => {
    const name = file.path.split(/[\\/]/).pop() ?? file.path;
    return file.path.toLowerCase().includes(needle) || name.toLowerCase().includes(needle);
  });
}

export function filterChangeTree(nodes: ChangeTreeNode[], query: string): ChangeTreeNode[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return nodes;
  }

  const matched: ChangeTreeNode[] = [];
  for (const node of nodes) {
    if (node.kind === "file") {
      if (node.path.toLowerCase().includes(needle) || node.name.toLowerCase().includes(needle)) {
        matched.push(node);
      }
      continue;
    }

    if (node.name.toLowerCase().includes(needle) || node.path.toLowerCase().includes(needle)) {
      matched.push(node);
      continue;
    }

    const children = filterChangeTree(node.children, query);
    if (children.length > 0) {
      matched.push({ ...node, children });
    }
  }
  return matched;
}
