import React from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';
import { notify } from '../services/notifications';

interface Props {
  toolName: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ToolErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while rendering this tool.',
    };
  }

  componentDidCatch(error: Error) {
    notify({
      type: 'error',
      title: `${this.props.toolName} Error`,
      message: error?.message || 'The tool encountered an unexpected error.',
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl bg-neutral-50 dark:bg-[#0D0D0D] border border-black/15 dark:border-white/15 p-6 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-black text-white dark:bg-white dark:text-black mx-auto flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-black dark:text-white">
              {this.props.toolName} paused due to an error
            </h2>
            <p className="text-xs font-mono text-neutral-500 max-w-md mx-auto break-words">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-medium hover:opacity-85 active:scale-95 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reload Tool</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
