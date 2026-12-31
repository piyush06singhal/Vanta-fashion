import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error('[VANTA ErrorBoundary]', error.name, error.message);
    try {
      const currentView = (
        window.location.pathname && window.location.pathname !== '/'
          ? window.location.pathname
          : window.location.hash || '/'
      )
        .split('?')[0]
        .slice(0, 80);
      void fetch('/api/observability/error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'error-boundary',
          name: (error.name || 'Error').slice(0, 80),
          message: (error.message || '').slice(0, 200),
          view: currentView,
        }),
      }).catch(() => undefined);
    } catch {
      // Never throw inside ErrorBoundary reporting
    }
  }

  private handleReload = () => {
    window.location.href = window.location.pathname;
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#080808] px-6 text-center text-[#F2F0EB]">
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#B6B0A7]">
            VANTA · Recovery
          </p>
          <h1 className="mt-4 font-display text-5xl font-bold uppercase leading-[0.9]">
            Something Interrupted Your Session.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#B6B0A7]">
            Your saved bag and account preferences remain safe. Reload the page to return to the studio archive.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-8 h-12 bg-[#F2F0EB] px-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#080808] transition-colors hover:bg-[#B6B0A7]"
          >
            Reload Application
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
