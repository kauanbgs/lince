import { Trophy } from "lucide-react";
import type { GameAchievements } from "../../types";
import { locale, t } from "../../i18n";
import "./Achievements.css";

/** How many badges the overview shows before "Ver todas". */
const SHELF = 18;

/** The game's achievements at a glance, on the game page's overview: the
 * progress and a shelf of badges, unlocked first. The full list stays in the
 * Conquistas tab. Hidden when the game has no set. */
export function AchievementsSummary({
  data,
  pending,
  onOpen,
}: {
  data: GameAchievements | undefined;
  pending: boolean;
  onOpen: () => void;
}) {
  if (pending)
    return (
      <section className="ra-summary-card" aria-busy="true">
        <header>
          <h2>{t("Conquistas")}</h2>
        </header>
        <div className="ra-shelf ra-shelf-loading">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      </section>
    );
  if (!data || data.state === "unsupported" || data.state === "noSet")
    return null;
  if (data.state !== "ready")
    return (
      <section className="ra-summary-card ra-summary-quiet">
        <Trophy size={20} />
        <p>
          {data.state === "signedOut"
            ? t(
                "Entre no RetroAchievements em Configurações → Conquistas para ver as conquistas deste jogo.",
              )
            : t(
                "As conquistas deste jogo aparecem depois da primeira partida.",
              )}
        </p>
      </section>
    );
  const all = data.achievements;
  const unlocked = all.filter((a) => a.unlocked);
  const points = all.reduce((sum, a) => sum + a.points, 0);
  const earned = unlocked.reduce((sum, a) => sum + a.points, 0);
  const complete = unlocked.length === all.length;
  const ordered = [...unlocked, ...all.filter((a) => !a.unlocked)];
  const shown = ordered.slice(0, SHELF);
  const number = (n: number) => n.toLocaleString(locale());
  return (
    <section className="ra-summary-card">
      <header>
        <h2>{t("Conquistas")}</h2>
        <button className="text-button" onClick={onOpen}>
          {t("Ver todas")}
        </button>
      </header>
      <div className="ra-summary-progress">
        <strong>
          {complete
            ? t("Todas as {total} conquistas", { total: all.length })
            : t("{unlocked} de {total} conquistas", {
                unlocked: unlocked.length,
                total: all.length,
              })}
        </strong>
        {data.source !== "steam" && (
          <span>
            {t("{earned} de {points} pontos", {
              earned: number(earned),
              points: number(points),
            })}
          </span>
        )}
      </div>
      <div
        className="ra-bar"
        role="progressbar"
        aria-label={t("Progresso nas conquistas")}
        aria-valuemin={0}
        aria-valuemax={all.length}
        aria-valuenow={unlocked.length}
      >
        <span
          style={{
            width: `${all.length ? (unlocked.length / all.length) * 100 : 0}%`,
          }}
        />
      </div>
      <ul className="ra-shelf">
        {shown.map((a) => (
          <li
            key={a.id}
            className={a.unlocked ? "unlocked" : ""}
            title={
              a.description && (a.unlocked || a.kind !== "hidden")
                ? `${a.title}: ${a.description}`
                : a.title
            }
          >
            <img
              src={a.unlocked ? a.badgeUrl : a.lockedBadgeUrl}
              alt={
                a.unlocked
                  ? t("{title}, desbloqueada", { title: a.title })
                  : t("{title}, bloqueada", { title: a.title })
              }
              loading="lazy"
            />
          </li>
        ))}
        {ordered.length > SHELF && (
          <li className="ra-shelf-more">
            <button onClick={onOpen}>+{ordered.length - SHELF}</button>
          </li>
        )}
      </ul>
    </section>
  );
}
