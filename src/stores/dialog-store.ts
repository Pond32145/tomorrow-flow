import { create } from "zustand";

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}

export type AppDialog =
  | "clone"
  | "createBranch"
  | "renameBranch"
  | "createTag"
  | "stash"
  | "remotes"
  | "settings"
  | "compare"
  | "merge"
  | "palette"
  | "search"
  | "gitFlowInit"
  | "gitFlowStart"
  | "gitFlowFinish"
  | null;

interface CredentialPrompt {
  host: string;
  username: string;
}

export interface SavedCredentials {
  username: string;
  token: string;
}

interface DialogState {
  confirmOpen: boolean;
  confirmOptions: ConfirmOptions | null;
  resolveConfirm: ((value: boolean) => void) | null;
  credentialOpen: boolean;
  credentialPrompt: CredentialPrompt | null;
  resolveCredential: ((value: SavedCredentials | null) => void) | null;
  dialog: AppDialog;
  payload: Record<string, string>;
  errorOpen: boolean;
  errorTitle: string;
  errorMessage: string;
  errorRaw: string;
  askConfirm: (options: ConfirmOptions) => Promise<boolean>;
  closeConfirm: (value: boolean) => void;
  askCredentials: (prompt: CredentialPrompt) => Promise<SavedCredentials | null>;
  closeCredentials: (value: SavedCredentials | null) => void;
  openDialog: (dialog: AppDialog, payload?: Record<string, string>) => void;
  closeDialog: () => void;
  setCloneOpen: (open: boolean) => void;
  showError: (title: string, message: string, raw?: string) => void;
  closeError: () => void;
  isOverlayOpen: () => boolean;
}

export const useDialogStore = create<DialogState>((set, get) => ({
  confirmOpen: false,
  confirmOptions: null,
  resolveConfirm: null,
  credentialOpen: false,
  credentialPrompt: null,
  resolveCredential: null,
  dialog: null,
  payload: {},
  errorOpen: false,
  errorTitle: "",
  errorMessage: "",
  errorRaw: "",
  askConfirm: (options) =>
    new Promise((resolve) => {
      set({ confirmOpen: true, confirmOptions: options, resolveConfirm: resolve });
    }),
  closeConfirm: (value) => {
    const resolve = get().resolveConfirm;
    resolve?.(value);
    set({ confirmOpen: false, confirmOptions: null, resolveConfirm: null });
  },
  askCredentials: (prompt) =>
    new Promise((resolve) => {
      set({ credentialOpen: true, credentialPrompt: prompt, resolveCredential: resolve });
    }),
  closeCredentials: (value) => {
    const resolve = get().resolveCredential;
    resolve?.(value);
    set({ credentialOpen: false, credentialPrompt: null, resolveCredential: null });
  },
  openDialog: (dialog, payload = {}) => set({ dialog, payload }),
  closeDialog: () => set({ dialog: null, payload: {} }),
  setCloneOpen: (open) => set({ dialog: open ? "clone" : null }),
  showError: (errorTitle, errorMessage, errorRaw = "") =>
    set({ errorOpen: true, errorTitle, errorMessage, errorRaw }),
  closeError: () => set({ errorOpen: false }),
  isOverlayOpen: () => {
    const state = get();
    return Boolean(state.dialog || state.errorOpen || state.confirmOpen || state.credentialOpen);
  },
}));
