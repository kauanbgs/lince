import { useRef } from "react";
import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { t } from "../i18n";
import { useLeave } from "../utils/motion";
import { readNotice } from "../utils/notice";

/** The app's passing notice, at the bottom of the window. */
export function Toast({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLeave(ref);
  const { text, failed } = readNotice(message);
  return (
    <div
      ref={ref}
      className={failed ? "toast failed" : "toast"}
      role={failed ? "alert" : "status"}
    >
      {failed ? <CircleAlert size={19} /> : <CheckCircle2 size={19} />}
      <span>{text}</span>
      <button
        className="icon-button"
        aria-label={t("Dismiss notification")}
        onClick={onClose}
      >
        <X size={16} />
      </button>
    </div>
  );
}
