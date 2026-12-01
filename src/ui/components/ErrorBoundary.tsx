import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Wat je in plaats van de kinderen ziet als er bij het tekenen een fout optreedt. */
  fallback: (error: unknown) => ReactNode;
  /** Verandert deze waarde (bijv. de instelling), dan probeert de boundary het opnieuw. */
  resetKey?: unknown;
}

type ErrorBoundaryState = { failed: false } | { failed: true; error: unknown };

/**
 * Vangt een fout bij het tekenen op, zodat de pagina niet leeg blijft maar een melding toont
 * (React kent hiervoor alleen een class-component).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { failed: true, error };
  }

  componentDidUpdate(previous: ErrorBoundaryProps) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    return this.state.failed ? this.props.fallback(this.state.error) : this.props.children;
  }
}
