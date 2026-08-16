export interface RemoteAuthTarget {
  protocol: "https" | "ssh";
  host: string;
  provider: string;
}

export function parseGitRemote(url: string): RemoteAuthTarget | null {
  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }

  const https = trimmed.match(/^https?:\/\/(?:[^@]+@)?([^/]+)/i);
  if (https?.[1]) {
    return { protocol: "https", host: https[1], provider: providerFromHost(https[1]) };
  }

  const ssh = trimmed.match(/^(?:ssh:\/\/)?git@([^/:]+)/i) ?? trimmed.match(/^ssh:\/\/([^/]+)/i);
  if (ssh?.[1]) {
    return { protocol: "ssh", host: ssh[1], provider: providerFromHost(ssh[1]) };
  }

  return null;
}

function providerFromHost(host: string) {
  if (host.includes("github")) return "github";
  if (host.includes("gitlab")) return "gitlab";
  if (host.includes("bitbucket")) return "bitbucket";
  return "other";
}
