import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-background px-6 text-center">
          <div className="text-[15px] font-medium">Tomorrow Flow hit a display error</div>
          <p className="max-w-[420px] text-[12.5px] text-muted">{this.state.error.message}</p>
          <button
            type="button"
            className="rounded-md bg-accent px-3 py-1.5 text-[12.5px] text-accent-foreground"
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
