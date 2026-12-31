import type { Space } from "../db/platforms";
import { t } from "../i18n";
import "./SpaceSwitch.css";

const names: Record<Space | "all", string> = {
  all: t("Tudo"),
  pc: t("PC"),
  consoles: t("Consoles"),
};

/** The page's title and its main choice in one: PC games or console games.
 * "Tudo" only exists while a search looks through both. */
export function SpaceSwitch({
  value,
  counts,
  searching = false,
  onChange,
}: {
  value: Space | "all";
  counts?: Record<Space, number>;
  searching?: boolean;
  onChange: (value: Space | "all") => void;
}) {
  const options: (Space | "all")[] = searching
    ? ["all", "pc", "consoles"]
    : ["pc", "consoles"];
  return (
    <div className="space-switch" role="group" aria-label={t("Tipo de jogo")}>
      {options.map((id) => (
        <button
          key={id}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {names[id]}
          {counts && (
            <small>
              {id === "all" ? counts.pc + counts.consoles : counts[id]}
            </small>
          )}
        </button>
      ))}
    </div>
  );
}
