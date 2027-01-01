import "./services/legacyStorage";
import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const App = lazy(() => import("./App").then(({ App }) => ({ default: App })));
import "./fonts.css";
import "./styles.css";
import "./shell.css";
import "./motion.css";
import { startAppearance } from "./services/appearance";
import { isRemote, isTauri } from "./services/transport";
import { hideBrowserMenu } from "./services/browserMenu";
import { isWebPlay } from "./services/webPlay";
import { bridge } from "./services/bridge";
import { adoptLanguage } from "./i18n";
import { t } from "./i18n";
// A paired phone gets the touch layout in shell.css.
document.documentElement.classList.toggle("remote", isRemote);
document.documentElement.classList.toggle("web-play", isWebPlay);
if (isWebPlay) document.title = t("Lince: jogue no navegador");
startAppearance();
if (isTauri) hideBrowserMenu();
const InGameOverlay = lazy(() =>
  import("./features/in-game/InGameOverlay").then(({ InGameOverlay }) => ({
    default: InGameOverlay,
  })),
);
const PartyChatOverlay = lazy(() =>
  import("./features/party/PartyChatOverlay").then(({ PartyChatOverlay }) => ({
    default: PartyChatOverlay,
  })),
);
const AchievementNoticeOverlay = lazy(() =>
  import("./features/achievements/AchievementNoticeOverlay").then(
    ({ AchievementNoticeOverlay }) => ({ default: AchievementNoticeOverlay }),
  ),
);
const flags = window as Window & {
  __LINCE_GAME_MENU__?: boolean;
  __LINCE_PARTY_CHAT__?: boolean;
  __LINCE_ACHIEVEMENT_NOTICE__?: boolean;
};
const partyChatWindow = Boolean(flags.__LINCE_PARTY_CHAT__);
const achievementWindow = Boolean(flags.__LINCE_ACHIEVEMENT_NOTICE__);
const inGameWindow =
  Boolean(flags.__LINCE_GAME_MENU__) || partyChatWindow || achievementWindow;
const client = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000,
      gcTime: 120000,
      refetchOnWindowFocus: true,
    },
  },
});
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <Suspense
        fallback={
          inGameWindow ? null : (
            <div className="app-boot" role="status">
              {t("Iniciando Lince…")}
            </div>
          )
        }
      >
        {achievementWindow ? (
          <AchievementNoticeOverlay />
        ) : partyChatWindow ? (
          <PartyChatOverlay />
        ) : inGameWindow ? (
          <InGameOverlay />
        ) : (
          <App />
        )}
      </Suspense>
    </QueryClientProvider>
  </React.StrictMode>,
);
// The window starts in the cached language; the saved choice wins, reloading
// once when they differ (first start, another device, or a changed setting).
bridge.settings().then(
  (settings) => adoptLanguage(settings.interfaceLanguage),
  () => undefined,
);
