import { Component } from "react";

// Catches render errors so one broken component doesn't blank the whole shop.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("UI error:", error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    // Navigating away clears the error.
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <p className="text-5xl mb-4">😕</p>
        <h1 className="text-2xl font-display font-bold text-gray-900 mb-2">Something went wrong</h1>
        <p className="text-gray-500 mb-6">Please refresh the page. If it keeps happening, try again in a few minutes.</p>
        <button
          onClick={() => window.location.reload()}
          className="px-6 py-3 bg-primary-700 hover:bg-primary-600 text-white font-bold rounded-2xl transition-colors"
        >
          Refresh page
        </button>
      </div>
    );
  }
}
