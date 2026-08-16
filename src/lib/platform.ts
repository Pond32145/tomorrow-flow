export function revealLabel(os: string): string {
  if (os === "windows") {
    return "Reveal in Explorer";
  }
  if (os === "macos") {
    return "Reveal in Finder";
  }
  return "Reveal in File Manager";
}

export function modifierLabel(os: string): string {
  return os === "macos" ? "⌘" : "Ctrl";
}
