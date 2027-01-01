// Takes in the games the player's torrent app finished, on any page.
import { useEffect } from "react";
import { t } from "../../i18n";
import { watchFolder } from "./magnets";

export function WatchFolder({
  refresh,
  notify,
}: {
  refresh: () => Promise<void>;
  notify: (message: string) => void;
}) {
  useEffect(
    () =>
      watchFolder((games) => {
        void refresh().then(() =>
          notify(
            games.length === 1
              ? t("{title} está na sua biblioteca.", {
                  title: games[0].game.title,
                })
              : t("{count} jogos na sua biblioteca.", { count: games.length }),
          ),
        );
      }),
    [refresh, notify],
  );
  return null;
}
