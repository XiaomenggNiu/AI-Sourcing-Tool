import type { ReactNode } from "react";

export interface PanelProps {
  title?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Panel({ title, meta, actions, children, className }: PanelProps) {
  const headingId =
    typeof title === "string" ? `panel-${title.replace(/\W+/g, "-").toLowerCase()}` : undefined;
  return (
    <section
      className={["tw-panel", className].filter(Boolean).join(" ")}
      aria-labelledby={headingId}
    >
      {(title || actions) && (
        <header className="tw-panel__header">
          <div>
            {title && (
              <h2 id={headingId} className="tw-panel__title">
                {title}
              </h2>
            )}
            {meta && <div className="tw-meta">{meta}</div>}
          </div>
          {actions && <div>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
