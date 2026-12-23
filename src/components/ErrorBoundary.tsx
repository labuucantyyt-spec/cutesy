import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected interface error occurred.',
    };
  }

  override componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error.message);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E2E0] rounded-xl p-6 space-y-4">
            <h1 className="font-display-serif text-2xl font-semibold text-[#1D1B1C]">
              Something interrupted the studio
            </h1>
            <p className="text-sm text-[#5F5A5C] leading-relaxed">
              Your saved vouches and embed templates remain safe. Reload to continue editing.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#1D1B1C] text-white rounded-lg hover:bg-[#332F31] transition-colors cursor-pointer whitespace-nowrap"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
