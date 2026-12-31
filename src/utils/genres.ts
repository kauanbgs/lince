import { t } from "../i18n";

/** The catalog names genres in English; the app shows them in its language. */
const names: Record<string, string> = {
  Action: t("Ação"),
  Adventure: t("Aventura"),
  "Beat 'em Up": t("Beat 'em up"),
  "Board Game": t("Tabuleiro"),
  Casino: t("Cassino"),
  Compilation: t("Coletâneas"),
  "Construction and Management Simulation": t("Construção e gestão"),
  Education: t("Educativo"),
  Fighting: t("Luta"),
  "Flight Simulator": t("Simulador de voo"),
  Horror: t("Terror"),
  "Life Simulation": t("Simulação de vida"),
  MMO: t("MMO"),
  Music: t("Música"),
  Party: t("Festa"),
  Pinball: t("Pinball"),
  Platform: t("Plataforma"),
  Puzzle: t("Quebra-cabeça"),
  Quiz: t("Perguntas e respostas"),
  Racing: t("Corrida"),
  "Role-Playing": t("RPG"),
  Sandbox: t("Sandbox"),
  Shooter: t("Tiro"),
  Sports: t("Esportes"),
  Stealth: t("Furtividade"),
  Strategy: t("Estratégia"),
  "Vehicle Simulation": t("Simulador de veículos"),
  "Visual Novel": t("Visual novel"),
};
export const genreName = (genre: string) => names[genre] ?? genre;
/** For the catalog's joined list, "Action · Platform". */
export const genreNames = (joined: string) =>
  joined.split(" · ").map(genreName).join(" · ");
