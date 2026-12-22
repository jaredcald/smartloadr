import { Component, type ReactNode } from 'react';

interface State {
  failed: boolean;
}

/**
 * Shows a way back instead of a blank page when a screen fails to draw.
 * Saved data is untouched: the failure is in drawing a screen, not in storage.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app">
        <div className="screen">
          <h1 className="title">Something went wrong</h1>
          <p className="hint">This screen couldn't be shown. Your workouts and profile are still saved on this phone.</p>
          <button onClick={() => window.location.reload()}>Start Again</button>
        </div>
      </div>
    );
  }
}
