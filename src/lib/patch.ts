import type { DiffHunk, FileDiff } from "@/types/git";

export function hunkToPatch(diff: FileDiff, hunk: DiffHunk): string {
  const oldPath = diff.oldPath || (diff.status === "A" ? "/dev/null" : diff.path);
  const newPath = diff.status === "D" ? "/dev/null" : diff.path;
  const oldLabel = oldPath === "/dev/null" ? "/dev/null" : `a/${oldPath}`;
  const newLabel = newPath === "/dev/null" ? "/dev/null" : `b/${newPath}`;
  const lines = [
    `diff --git a/${diff.oldPath || diff.path} b/${diff.path}`,
    `--- ${oldLabel}`,
    `+++ ${newLabel}`,
    hunk.header.startsWith("@@") ? hunk.header : `@@ ${hunk.header} @@`,
  ];
  for (const line of hunk.lines) {
    if (line.kind === "add") lines.push(`+${line.content}`);
    else if (line.kind === "delete") lines.push(`-${line.content}`);
    else if (line.kind === "meta") lines.push(line.content.startsWith("\\") ? line.content : `\\ ${line.content}`);
    else lines.push(` ${line.content}`);
  }
  if (!lines[lines.length - 1].endsWith("\n")) {
    return `${lines.join("\n")}\n`;
  }
  return lines.join("\n");
}
