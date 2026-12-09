import type { ReactNode } from "react";

export interface ChipProps {
  children: ReactNode;
  /** When set, the chip is a toggle button with aria-pressed. */
  selected?: boolean;
  onToggle?: () => void;
  /** When set, renders a remove control with an accessible label. */
  onRemove?: () => void;
  removeLabel?: string;
}

export function Chip({ children, selected, onToggle, onRemove, removeLabel }: ChipProps) {
  if (onToggle) {
    return (
      <button type="button" className="antra-chip" aria-pressed={!!selected} onClick={onToggle}>
        {children}
      </button>
    );
  }
  return (
    <span className="antra-chip">
      {children}
      {onRemove && (
        <button
          type="button"
          className="antra-chip__remove"
          aria-label={removeLabel ?? `Remove ${typeof children === "string" ? children : "item"}`}
          onClick={onRemove}
        >
          ×
        </button>
      )}
    </span>
  );
}
