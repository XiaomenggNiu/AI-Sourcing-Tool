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
      className={["antra-panel", className].filter(Boolean).join(" ")}
      aria-labelledby={headingId}
    >
      {(title || actions) && (
        <header className="antra-panel__header">
          <div>
            {title && (
              <h2 id={headingId} className="antra-panel__title">
                {title}
              </h2>
            )}
            {meta && <div className="antra-meta">{meta}</div>}
          </div>
          {actions && <div>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
