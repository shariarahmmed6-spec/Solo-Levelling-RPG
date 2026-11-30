import { Component, ReactNode } from 'react';

interface EffectsErrorBoundaryProps {
  children: ReactNode;
}

interface EffectsErrorBoundaryState {
  hasError: boolean;
}

/**
 * Silent fault-isolation boundary for lazy-loaded visual effects.
 * Guarantees the core application always renders normally even if canvas,
 * animations, or optional effect modules fail in restricted environments.
 */
export class EffectsErrorBoundary extends Component<
  EffectsErrorBoundaryProps,
  EffectsErrorBoundaryState
> {
  declare readonly props: EffectsErrorBoundaryProps;
  state: EffectsErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): EffectsErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Intentionally silent: degraded visuals must never disrupt app usage
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export default EffectsErrorBoundary;
