import type { ReactNode } from "react";
/** The page title lives in the app header; this row holds the page's own
 * description and actions. */
export function PageHeader({
  lead,
  description,
  actions,
}: {
  title?: string;
  /** Takes the description's place, such as the PC or consoles switch. */
  lead?: ReactNode;
  description?: string;
  actions?: ReactNode;
}) {
  if (!lead && !description && !actions) return null;
  return (
    <header className="page-heading">
      {lead}
      {description && <p>{description}</p>}
      {actions && <div className="page-heading-actions">{actions}</div>}
    </header>
  );
}
