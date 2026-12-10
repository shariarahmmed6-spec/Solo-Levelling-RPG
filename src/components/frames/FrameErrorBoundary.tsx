import React from 'react';

interface FrameErrorBoundaryProps {
  frameId: string;
  fallbackColor?: string;
  children: React.ReactNode;
}

interface FrameErrorBoundaryState {
  hasError: boolean;
}

/**
 * Isolates premium SVG frame rendering failures so an avatar and profile card
 * always render cleanly with a crisp border fallback.
 */
export class FrameErrorBoundary extends React.Component<
  FrameErrorBoundaryProps,
  FrameErrorBoundaryState
> {
  declare props: Readonly<FrameErrorBoundaryProps>;
  state: FrameErrorBoundaryState = { hasError: false };
  declare setState: (
    state:
      | FrameErrorBoundaryState
      | Partial<FrameErrorBoundaryState>
      | ((prevState: Readonly<FrameErrorBoundaryState>) => FrameErrorBoundaryState | Partial<FrameErrorBoundaryState> | null)
      | null
  ) => void;

  constructor(props: FrameErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): FrameErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: FrameErrorBoundaryProps): void {
    if (prevProps.frameId !== this.props.frameId && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error): void {
    console.warn(`[IdentityFrame] Fallback activated for ${this.props.frameId}:`, error.message);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      const color = this.props.fallbackColor || '#71717A';
      return (
        <span
          aria-hidden="true"
          data-frame-error-fallback="true"
          className="pointer-events-none absolute inset-0 rounded-[4px] border-2"
          style={{ borderColor: color }}
        />
      );
    }
    return this.props.children;
  }
}
