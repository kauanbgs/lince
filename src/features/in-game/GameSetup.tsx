import { useEffect, useRef, useState } from "react";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import {
  AuroraCanvas,
  greenAurora,
  type AuroraLook,
} from "../../../shared/AuroraCanvas";
import { BrandMark } from "../../components/Brand";
import { t } from "../../i18n";
import { isDesktop } from "../../services/bridge";
import { listen } from "../../services/transport";
import "./GameSetup.css";

/** What Lince is installing before a game opens, or "" when it is nothing. */
export function useGameSetup() {
  const [step, setStep] = useState("");
  useEffect(() => {
    if (!isDesktop) return;
    const unlisten = listen<string>("game-setup", ({ payload }) =>
      setStep(payload && t(payload)),
    );
    return () => {
      void unlisten.then((fn) => fn());
    };
  }, []);
  return step;
}

/** The first time a game needs something installed, this is the wait. */
export function GameSetup({ step }: { step: string }) {
  const look = useRef<AuroraLook>(greenAurora);
  return (
    <div className="game-setup" role="status" aria-live="polite">
      <AuroraCanvas className="game-setup-aurora" focus={0.8} look={look} />
      <BrandMark />
      <h1>{t("Estamos deixando tudo pronto para você")}</h1>
      <p>{step}</p>
      <div className="game-setup-bar" aria-hidden="true">
        <i />
      </div>
      <small>
        {t("Isso só acontece na primeira vez. O jogo abre sozinho.")}
      </small>
    </div>
  );
}
