export interface RectSnapshot {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type VisualEffectEvent =
  | {
      kind: 'questComplete';
      questId: string;
      xpAwarded: number;
      coinsAwarded: number;
      originRect?: RectSnapshot | null;
    }
  | {
      kind: 'screenImpact';
      intensity: 'subtle' | 'major' | 'legendary';
      flash?: boolean;
      shake?: boolean;
      accentOverride?: string;
    };

type VisualEffectListener = (event: VisualEffectEvent) => void;

const listeners = new Set<VisualEffectListener>();

export function emitVisualEffect(event: VisualEffectEvent): void {
  if (listeners.size === 0) return;
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // Never allow an effect listener error to interrupt core app logic
    }
  });
}

export function subscribeVisualEffects(listener: VisualEffectListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function captureElementRect(el: Element | null | undefined): RectSnapshot | null {
  if (!el || typeof el.getBoundingClientRect !== 'function') return null;
  try {
    const r = el.getBoundingClientRect();
    if (!Number.isFinite(r.left) || !Number.isFinite(r.top) || (r.width === 0 && r.height === 0)) {
      return null;
    }
    return {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height
    };
  } catch {
    return null;
  }
}
