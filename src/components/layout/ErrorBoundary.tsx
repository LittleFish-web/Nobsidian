import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { tGlobal } from '../../store/useLanguageStore';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || tGlobal('error.defaultMessage'),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Nobsidian ErrorBoundary]', error, info);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center rounded-none bg-[var(--bg-primary)] p-6">
          <div className="w-full max-w-md border border-rose-500/30 bg-[var(--bg-secondary)] p-6 text-center rounded-none">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center bg-rose-500/15 text-rose-500">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {this.props.title || tGlobal('error.defaultTitle')}
            </h3>
            <p className="mt-1.5 break-words font-mono text-xs text-rose-500">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-4 inline-flex items-center gap-1.5 bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{tGlobal('error.reloadPanel')}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
