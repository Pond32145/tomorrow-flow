import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { gitApi } from "@/lib/git";
import { toCommandError, type AccountsState, type SshKeyInfo } from "@/types/git";

const PROVIDERS: { id: string; label: string; host: string }[] = [
  { id: "github", label: "GitHub", host: "github.com" },
  { id: "gitlab", label: "GitLab", host: "gitlab.com" },
  { id: "bitbucket", label: "Bitbucket", host: "bitbucket.org" },
  { id: "other", label: "Other", host: "" },
];

export function AccountsPanel() {
  const [state, setState] = useState<AccountsState | null>(null);
  const [keys, setKeys] = useState<SshKeyInfo[]>([]);
  const [provider, setProvider] = useState("github");
  const [host, setHost] = useState("github.com");
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    const [nextState, nextKeys] = await Promise.all([gitApi.listAccounts(), gitApi.listSshKeys()]);
    setState(nextState);
    setKeys(nextKeys);
  }

  useEffect(() => {
    void refresh().catch((item: unknown) => setError(toCommandError(item).message));
  }, []);

  function onProvider(next: string) {
    setProvider(next);
    const match = PROVIDERS.find((item) => item.id === next);
    if (match?.host) {
      setHost(match.host);
    }
  }

  async function onSave() {
    setBusy(true);
    setError("");
    try {
      setState(await gitApi.saveAccount(provider, host, username, token));
      setToken("");
      toast.success("Account saved");
    } catch (item) {
      setError(toCommandError(item).message);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    setBusy(true);
    try {
      setState(await gitApi.deleteAccount(id));
    } catch (item) {
      setError(toCommandError(item).message);
    } finally {
      setBusy(false);
    }
  }

  async function onGenerateKey() {
    setBusy(true);
    setError("");
    try {
      setKeys(await gitApi.generateSshKey(username));
      toast.success("SSH key created");
    } catch (item) {
      setError(toCommandError(item).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyKey(value: string) {
    await navigator.clipboard.writeText(value);
    toast.success("Public key copied");
  }

  async function addToAgent(path: string) {
    try {
      await gitApi.addSshKeyToAgent(path);
      toast.success("Key added to SSH agent");
    } catch (item) {
      setError(toCommandError(item).message);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="text-[13px] font-medium">Hosting accounts</div>
        <p className="mt-1 text-[12px] text-muted">
          Save a personal access token once. Fetch, Pull, and Push then use the token from the system keyring, like Fork.
        </p>
        {state?.helperLabel ? (
          <p className="mt-1 text-[12px] text-muted">Stored in {state.helperLabel}.</p>
        ) : null}
      </div>

      {state?.accounts.length ? (
        <div className="divide-y divide-border border-y border-border">
          {state.accounts.map((account) => (
            <div key={account.id} className="flex items-center justify-between gap-2 py-1.5">
              <div className="min-w-0">
                <div className="truncate">{account.username}</div>
                <div className="truncate font-mono text-[11px] text-muted">
                  {account.protocol}://{account.host}
                </div>
              </div>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void onDelete(account.id)}>
                Remove
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[12px] text-muted">No hosting accounts yet.</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label>Provider</Label>
          <select
            className="flex h-8 w-full rounded-md border border-border bg-background px-2.5 text-[13px]"
            value={provider}
            onChange={(event) => onProvider(event.target.value)}
          >
            {PROVIDERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Host</Label>
          <Input value={host} onChange={(event) => setHost(event.target.value)} placeholder="github.com" />
        </div>
        <div className="space-y-1.5">
          <Label>Username</Label>
          <Input value={username} onChange={(event) => setUsername(event.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Personal access token</Label>
          <Input type="password" value={token} onChange={(event) => setToken(event.target.value)} />
        </div>
      </div>
      <Button disabled={busy} onClick={() => void onSave()}>
        Save account
      </Button>

      <div className="border-t border-border pt-4">
        <div className="text-[13px] font-medium">SSH keys</div>
        <p className="mt-1 text-[12px] text-muted">
          For git@ remotes, add the public key to GitHub/GitLab, then load it into the SSH agent.
        </p>
        {keys.length === 0 ? (
          <p className="mt-2 text-[12px] text-muted">No SSH keys in ~/.ssh yet.</p>
        ) : (
          <div className="mt-2 space-y-2">
            {keys.map((key) => (
              <div key={key.path} className="rounded-md border border-border p-2">
                <div className="font-medium">{key.name}</div>
                <div className="mt-1 break-all font-mono text-[10.5px] text-muted">{key.publicKey}</div>
                <div className="mt-2 flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => void copyKey(key.publicKey)}>
                    Copy public key
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void addToAgent(key.path)}>
                    Add to agent
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        <Button className="mt-2" disabled={busy} onClick={() => void onGenerateKey()}>
          Generate SSH key
        </Button>
      </div>

      {error ? <p className="text-[12px] text-danger">{error}</p> : null}
    </div>
  );
}
