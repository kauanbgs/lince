import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Trophy } from "lucide-react";
import { invoke } from "../../services/transport";
import type { Achievement, GameAchievements } from "../../types";
import { t } from "../../i18n";
import "../in-game/InGameOverlay.css";
import "./AchievementNotice.css";

/** One unlock as the runtime reported it. */
interface LiveUnlock {
  libraryItemId: string;
  achievementId: number;
  points: number;
  hardcore: boolean;
}

interface Notice extends LiveUnlock {
  key: number;
  achievement?: Achievement;
}

/** How long each notice stays, entrance and exit included. */
export const NOTICE_MS = 5200;

/** Achievement unlocks over a running game, in their own click-through window. */
export function AchievementNoticeOverlay() {
  const [queue, setQueue] = useState<Notice[]>([]);
  const sets = useRef(new Map<string, Promise<Achievement[]>>());
  const read = (id: string) => {
    let set = sets.current.get(id);
    if (!set) {
      set = invoke<GameAchievements>("game_achievements", { id }).then(
        (data) => (data.state === "ready" ? data.achievements : []),
        () => [],
      );
      sets.current.set(id, set);
    }
    return set;
  };
  useEffect(() => {
    document.documentElement.classList.add("in-game-overlay");
    let next = 0;
    const game = listen<string>("achievement-notice-game", ({ payload }) => {
      // A new session: read the set fresh, unlocks included.
      sets.current.delete(payload);
      void read(payload);
    });
    const unlocked = listen<LiveUnlock>("achievement-notice", ({ payload }) => {
      const key = next++;
      setQueue((previous) => [...previous, { ...payload, key }]);
      void read(payload.libraryItemId).then((achievements) => {
        const achievement = achievements.find(
          (item) => item.id === payload.achievementId,
        );
        if (!achievement) return;
        setQueue((previous) =>
          previous.map((notice) =>
            notice.key === key ? { ...notice, achievement } : notice,
          ),
        );
      });
    });
    const clear = listen("achievement-notice-clear", () => setQueue([]));
    return () => {
      void game.then((unlisten) => unlisten());
      void unlocked.then((unlisten) => unlisten());
      void clear.then((unlisten) => unlisten());
    };
  }, []);
  const current = queue[0];
  // One notice at a time; the window hides once the last one has gone.
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => {
      setQueue((previous) => {
        const rest = previous.slice(1);
        if (!rest.length)
          void invoke("achievement_notice_hide").catch(() => {});
        return rest;
      });
    }, NOTICE_MS);
    return () => clearTimeout(timer);
  }, [current?.key]);
  return (
    <main className="ra-notice-layer" aria-live="polite">
      {current && <AchievementNotice key={current.key} notice={current} />}
    </main>
  );
}

function AchievementNotice({ notice }: { notice: Notice }) {
  const { achievement } = notice;
  const points = achievement?.points ?? notice.points;
  return (
    <section
      className="ra-notice"
      style={{ ["--ra-notice-ms" as string]: `${NOTICE_MS}ms` }}
    >
      <div className="ra-notice-badge">
        {achievement?.badgeUrl ? (
          <img src={achievement.badgeUrl} alt="" />
        ) : (
          <Trophy size={30} aria-hidden />
        )}
      </div>
      <div className="ra-notice-text">
        <p className="ra-notice-kicker">
          {notice.hardcore
            ? t("Conquista desbloqueada no modo hardcore")
            : t("Conquista desbloqueada")}
        </p>
        <h2>{achievement?.title ?? t("Nova conquista")}</h2>
        {achievement?.description && <p>{achievement.description}</p>}
      </div>
      {points > 0 && (
        <strong className="ra-notice-points">
          {t("+{points} pts", { points })}
        </strong>
      )}
      <span className="ra-notice-timer" aria-hidden />
    </section>
  );
}
