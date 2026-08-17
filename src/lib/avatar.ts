import { md5 } from "@/lib/md5";

const cache = new Map<string, string | null>();

export function avatarUrl(email?: string | null): string | null {
  const normalized = email?.trim().toLowerCase() ?? "";
  if (!normalized) {
    return null;
  }
  const cached = cache.get(normalized);
  if (cached !== undefined) {
    return cached;
  }

  const github = normalized.match(/^(?:\d+\+)?([a-z0-9-]+)@users\.noreply\.github\.com$/);
  if (github) {
    const url = `https://github.com/${github[1]}.png?size=64`;
    cache.set(normalized, url);
    return url;
  }

  const gitlab = normalized.match(/^(?:\d+[+-])?([a-z0-9._-]+)@users\.noreply\.gitlab\.com$/);
  if (gitlab) {
    const url = `https://gitlab.com/${gitlab[1]}/-/avatar?s=64`;
    cache.set(normalized, url);
    return url;
  }

  const url = `https://www.gravatar.com/avatar/${md5(normalized)}?s=64&d=404`;
  cache.set(normalized, url);
  return url;
}
