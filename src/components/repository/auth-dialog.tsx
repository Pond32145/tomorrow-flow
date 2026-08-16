import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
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
import { useDialogStore } from "@/stores/dialog-store";

export function AuthDialog() {
  const open = useDialogStore((s) => s.credentialOpen);
  const prompt = useDialogStore((s) => s.credentialPrompt);
  const closeCredentials = useDialogStore((s) => s.closeCredentials);
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");

  useEffect(() => {
    if (open) {
      setUsername(prompt?.username ?? "");
      setToken("");
    }
  }, [open, prompt?.username]);

  function submit() {
    if (!username.trim() || !token.trim()) {
      return;
    }
    closeCredentials({ username: username.trim(), token: token.trim() });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeCredentials(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign in to {prompt?.host ?? "Git remote"}</DialogTitle>
          <DialogDescription>
            Enter your username and password or personal access token. Tomorrow Flow will save them on this computer for the next Fetch, Pull, and Push.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="auth-user">Username</Label>
            <Input
              id="auth-user"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auth-token">Password or token</Label>
            <Input
              id="auth-token"
              type="password"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") submit();
              }}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => closeCredentials(null)}>
            Cancel
          </Button>
          <Button variant="accent" disabled={!username.trim() || !token.trim()} onClick={submit}>
            Save and continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
