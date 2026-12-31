import { BadgeCheck } from "lucide-react";
import { t } from "../../i18n";
import "./VerifiedBadge.css";

/** Beside the name of an account the Lince team confirmed. */
export function VerifiedBadge({
  verified,
  size = 15,
}: {
  verified?: boolean;
  size?: number;
}) {
  if (!verified) return null;
  return (
    <span
      className="verified-badge"
      role="img"
      aria-label={t("Conta verificada")}
      title={t("Conta verificada")}
    >
      <BadgeCheck size={size} aria-hidden="true" />
    </span>
  );
}
