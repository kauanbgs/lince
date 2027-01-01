import { AppearanceEditor } from "./AppearanceEditor";
import { BrandMark } from "../../components/Brand";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Check, AlertCircle, Folder } from "lucide-react";
import { bridge, isDesktop, isRemote } from "../../services/bridge";
import { isTauri } from "../../services/transport";
import { defaultSettings, type AppSettings, type GameScope } from "../../types";
import { forgetCatalog } from "../../hooks/useGameScope";
import { adoptLanguage, t } from "../../i18n";
import { LanguageSelect } from "../../components/LanguageSelect";
import { AchievementsAccount } from "../achievements/AchievementsAccount";
import { KeyboardSettings } from "./KeyboardSettings";
import {
  ConnectToLibrary,
  LibraryServerSettings,
} from "./LibraryServerSettings";
import { LibraryServerGuide } from "./LibraryServerGuide";
import { failed } from "../../utils/notice";
import "./SettingsPage.css";
export type Section =
  | "General"
  | "Games"
  | "Keyboard"
  | "Achievements"
  | "Downloads"
  | "Server"
  | "Appearance"
  | "Advanced";
const sections: {
  id: Section;
  label: string;
  description: string;
}[] = [
  {
    id: "General",
    label: t("Geral"),
    description: t("Como o Lince abre, joga e se atualiza."),
  },
  {
    id: "Games",
    label: t("Jogos"),
    description: t("Como a imagem dos jogos aparece e as atualizações do PS3."),
  },
  {
    id: "Keyboard",
    label: t("Teclado"),
    description: t("Escolha as teclas que jogam no lugar do controle."),
  },
  {
    id: "Achievements",
    label: t("Conquistas"),
    description: t("Sua conta do RetroAchievements e o modo hardcore."),
  },
  {
    id: "Downloads",
    label: t("Downloads"),
    description: t("Onde os jogos ficam e o que fazer quando terminam."),
  },
  {
    id: "Server",
    label: t("Servidor"),
    description: t(
      "Compartilhe sua biblioteca com outros PCs, na rede local ou pelo Tailscale.",
    ),
  },
  {
    id: "Appearance",
    label: t("Aparência"),
    description: t("Tema, tamanho dos jogos, animações e sons."),
  },
  {
    id: "Advanced",
    label: t("Avançado"),
    description: t("Pastas internas do aplicativo e ferramentas técnicas."),
  },
];
const pathLabels: Record<string, string> = {
  database: t("Banco de dados"),
  cache: "Cache",
  logs: t("Registros"),
};
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      <h3>{title}</h3>
      <div className="settings-group-body">{children}</div>
    </section>
  );
}
function Switch({
  label,
  on,
  disabled,
  onToggle,
}: {
  label: string;
  on: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      role="switch"
      aria-label={label}
      aria-checked={on}
      disabled={disabled}
      className={`switch ${on ? "on" : ""}`}
      onClick={onToggle}
    >
      <span />
    </button>
  );
}
/** A choice whose options show what they do, each in a small picture. */
function Pictured<T extends string>({
  label,
  value,
  options,
  onChoose,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; picture: ReactNode }[];
  onChoose: (value: T) => void;
}) {
  return (
    <div className="setting-pictures" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          aria-pressed={option.value === value}
          onClick={() => onChoose(option.value)}
        >
          {option.picture}
          {option.label}
        </button>
      ))}
    </div>
  );
}
export function SettingsPage({
  notify,
  languageInput,
  initialSection = "General",
}: {
  notify: (s: string) => void;
  languageInput?: RefObject<((key: string) => boolean) | null>;
  initialSection?: Section;
}) {
  const [section, setSection] = useState<Section>(initialSection);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const writes = useRef(Promise.resolve());
  const version = useRef(0);
  const client = useQueryClient();
  const { data: settings = defaultSettings } = useQuery({
    queryKey: ["settings"],
    queryFn: bridge.settings,
  });
  const { data: autostart } = useQuery({
    queryKey: ["autostart"],
    queryFn: bridge.autostart,
    staleTime: Infinity,
  });
  const { data: paths } = useQuery({
    queryKey: ["paths"],
    queryFn: bridge.appPaths,
  });
  async function save(patch: Partial<AppSettings>) {
    const revision = ++version.current;
    setSaving(true);
    setSaveError("");
    await client.cancelQueries({ queryKey: ["settings"] });
    const next = {
      ...defaultSettings,
      ...client.getQueryData<AppSettings>(["settings"]),
      ...patch,
    };
    client.setQueryData(["settings"], next);
    // Preserve consecutive edits and serialize native writes instead of racing snapshots.
    writes.current = writes.current
      .catch(() => undefined)
      .then(async () => {
        await bridge.saveSettings(next);
      });
    try {
      await writes.current;
      if (revision === version.current) client.setQueryData(["settings"], next);
      return true;
    } catch (e) {
      if (revision === version.current) {
        setSaveError(String(e));
        notify(failed(e));
        await client.invalidateQueries({ queryKey: ["settings"] });
      }
      return false;
    } finally {
      if (revision === version.current) setSaving(false);
    }
  }
  const current = sections.find((s) => s.id === section)!;
  return (
    <div className="page-content settings-page">
      <nav className="settings-nav" aria-label={t("Seções das configurações")}>
        {sections.map((s) => (
          <button
            className={s.id === section ? "selected" : ""}
            aria-current={s.id === section ? "page" : undefined}
            key={s.id}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <div className="settings-panel" key={section}>
        <header className="settings-head">
          <div>
            <h2>{current.label}</h2>
            <p>{current.description}</p>
          </div>
          <span
            className="saved-status"
            data-error={Boolean(saveError)}
            role="status"
          >
            {saveError ? <AlertCircle size={15} /> : <Check size={15} />}
            {saving
              ? t("Salvando…")
              : saveError
                ? t("Alteração não salva")
                : t("Salvamento automático")}
          </span>
        </header>
        {saveError && (
          <p className="error-message" role="alert">
            {t("Não foi possível salvar. As preferências foram recarregadas.")}{" "}
            {saveError}
          </p>
        )}
        {section === "General" ? (
          <>
            <Group title={t("Jogando")}>
              <div className="setting-row">
                <div>
                  <strong>{t("Continuar de onde parou")}</strong>
                  <p>
                    {t(
                      "No runtime integrado, salva ao encerrar normalmente e retoma ao jogar novamente. Depende do suporte a estados do core.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Continuar de onde parou")}
                  on={settings.autoResume !== false}
                  disabled={saving}
                  onToggle={() =>
                    void save({ autoResume: settings.autoResume === false })
                  }
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Salvar automaticamente")}</strong>
                  <p>
                    {t(
                      "Grava o jogo no estado automático de tempos em tempos, sem mexer nos seus slots. Não vale para jogo online, modo hardcore e PS2.",
                    )}
                  </p>
                </div>
                <select
                  aria-label={t("Salvar automaticamente")}
                  value={String(settings.autoSaveMinutes ?? 0)}
                  onChange={(e) =>
                    void save({
                      autoSaveMinutes: Number(
                        e.target.value,
                      ) as AppSettings["autoSaveMinutes"],
                    })
                  }
                >
                  <option value="0">{t("Desligado")}</option>
                  {[5, 10, 15, 30, 60].map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {t("A cada {n} min", { n: minutes })}
                    </option>
                  ))}
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Coop de sofá")}</strong>
                  <p>
                    {t(
                      "O runtime integrado configura até 4 controles na ordem detectada. Conecte-os antes de jogar. A quantidade de jogadores depende do jogo; multitap não é ativado automaticamente.",
                    )}
                  </p>
                </div>
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Fluidez no celular")}</strong>
                  <p>
                    {t(
                      "Quadros por segundo do vídeo enviado ao celular. 60 deixa o movimento mais suave, mas pesa mais no PC e no Wi-Fi.",
                    )}
                  </p>
                </div>
                <select
                  aria-label={t("Fluidez no celular")}
                  value={String(settings.phoneFrameRate ?? 30)}
                  onChange={(e) =>
                    void save({
                      phoneFrameRate: Number(
                        e.target.value,
                      ) as AppSettings["phoneFrameRate"],
                    })
                  }
                >
                  <option value="30">{t("30 quadros/s · recomendado")}</option>
                  <option value="60">{t("60 quadros/s · mais suave")}</option>
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Mostrar o jogo no Discord")}</strong>
                  <p>
                    {t(
                      "Seus amigos no Discord veem o jogo, o console e a capa enquanto você joga. Precisa do Discord aberto neste computador.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Mostrar o jogo no Discord")}
                  on={settings.discordPresence === true}
                  disabled={saving}
                  onToggle={() =>
                    void save({
                      discordPresence: settings.discordPresence !== true,
                    }).then(() => bridge.discordPresenceSync())
                  }
                />
              </div>
            </Group>
            <Group title={t("Sistema")}>
              <div className="setting-row">
                <div>
                  <strong>{t("Jogos no catálogo")}</strong>
                  <p>
                    {t(
                      "Vale para o catálogo, a busca, as recomendações, o Big Picture e o celular. Os jogos da sua biblioteca continuam lá.",
                    )}
                  </p>
                </div>
                <select
                  aria-label={t("Jogos no catálogo")}
                  disabled={saving}
                  value={settings.gameScope ?? "all"}
                  onChange={(e) =>
                    void save({
                      gameScope: e.target.value as GameScope,
                    }).then((saved) => {
                      if (saved) forgetCatalog(client);
                    })
                  }
                >
                  <option value="all">{t("Normal (PC e consoles)")}</option>
                  <option value="classics">
                    {t("Retrô (só os clássicos)")}
                  </option>
                  <option value="pc">{t("PC (só jogos de PC)")}</option>
                </select>
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Idioma da interface")}</strong>
                  <p>
                    {t(
                      "Muda os textos do Lince. O aplicativo reabre a tela ao trocar. Menus dos emuladores externos seguem o idioma deles.",
                    )}
                  </p>
                </div>
                <LanguageSelect
                  input={languageInput}
                  value={settings.interfaceLanguage ?? "system"}
                  disabled={saving}
                  onChange={(next) => {
                    // The window reloads in the new language once saved.
                    void save({ interfaceLanguage: next }).then(
                      (saved) => saved && adoptLanguage(next),
                    );
                  }}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Atualizar automaticamente")}</strong>
                  <p>
                    {t(
                      "Baixa novas versões em segundo plano e instala ao abrir o Lince.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Atualizar automaticamente")}
                  on={settings.autoUpdate !== false}
                  onToggle={() =>
                    void save({ autoUpdate: settings.autoUpdate === false })
                  }
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Iniciar com o sistema")}</strong>
                  <p>
                    {t(
                      "Abre o Lince sozinho quando você entra no Windows. Vem desligado.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Iniciar com o sistema")}
                  on={autostart === true}
                  disabled={!isDesktop || isRemote || autostart === undefined}
                  onToggle={() =>
                    void bridge
                      .setAutostart(!autostart)
                      .then(() =>
                        client.invalidateQueries({ queryKey: ["autostart"] }),
                      )
                      .catch((e) => notify(failed(e)))
                  }
                />
              </div>
            </Group>
          </>
        ) : section === "Games" ? (
          <>
            <Group title={t("Imagem")}>
              <div className="setting-row setting-row-stack">
                <div>
                  <strong>{t("Formato da tela dos jogos")}</strong>
                  <p>
                    {t(
                      "Mantenha a proporção original ou estique a imagem para preencher toda a tela, mesmo que ela fique mais larga. Vale para PS2 e jogos retrô no runtime integrado, a partir do próximo jogo aberto.",
                    )}
                  </p>
                </div>
                <Pictured
                  label={t("Formato da tela dos jogos")}
                  value={settings.gameScreenMode ?? "stretch"}
                  onChoose={(gameScreenMode) => void save({ gameScreenMode })}
                  options={[
                    {
                      value: "original",
                      label: t("Proporção original"),
                      picture: (
                        <span className="picture-screen">
                          <span>
                            <BrandMark />
                          </span>
                        </span>
                      ),
                    },
                    {
                      value: "stretch",
                      label: t("Esticar para preencher"),
                      picture: (
                        <span className="picture-screen stretched">
                          <span>
                            <BrandMark />
                          </span>
                        </span>
                      ),
                    },
                  ]}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Resolução do PlayStation 2")}</strong>
                  <p>
                    {t(
                      "Desenha os jogos de PS2 em uma resolução maior que a do console, deixando a imagem mais nítida. Valores altos exigem mais da placa de vídeo. Vale a partir do próximo jogo aberto.",
                    )}
                  </p>
                </div>
                <select
                  aria-label={t("Resolução do PlayStation 2")}
                  value={settings.ps2Resolution ?? "2x"}
                  onChange={(e) =>
                    void save({
                      ps2Resolution: e.target
                        .value as AppSettings["ps2Resolution"],
                    })
                  }
                >
                  <option value="1x">{t("Nativa (640×448)")}</option>
                  <option value="2x">
                    {t("2x · recomendado (~1280×896)")}
                  </option>
                  <option value="4x">
                    {t("4x · mais nítido (~2560×1792)")}
                  </option>
                  <option value="8x">{t("8x · muito pesado")}</option>
                </select>
              </div>
            </Group>
            <Group title={t("Party")}>
              <div className="setting-row">
                <div>
                  <strong>{t("Qualidade da imagem da Party")}</strong>
                  <p>
                    {t(
                      "Tamanho máximo da imagem enviada aos convidados. 1080p fica mais nítido, mas exige um PC mais forte e uma conexão rápida; a Party reduz sozinha se a conexão não aguentar.",
                    )}
                  </p>
                </div>
                <select
                  aria-label={t("Qualidade da imagem da Party")}
                  value={settings.partyResolution ?? "720p"}
                  onChange={(e) =>
                    void save({
                      partyResolution: e.target
                        .value as AppSettings["partyResolution"],
                    })
                  }
                >
                  <option value="720p">{t("720p · recomendado")}</option>
                  <option value="1080p">{t("1080p · mais nítido")}</option>
                </select>
              </div>
            </Group>
            <Group title={t("Atualizações")}>
              <div className="setting-row">
                <div>
                  <strong>{t("Atualizar jogos de PlayStation 3")}</strong>
                  <p>
                    {t(
                      "Antes de abrir um jogo de PS3, baixa e instala a última atualização oficial dele. Muitos jogos rodam melhor atualizados.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Atualizar jogos de PlayStation 3")}
                  on={settings.ps3Updates === true}
                  onToggle={() =>
                    void save({ ps3Updates: settings.ps3Updates !== true })
                  }
                />
              </div>
            </Group>
          </>
        ) : section === "Keyboard" ? (
          <KeyboardSettings settings={settings} save={save} />
        ) : section === "Achievements" ? (
          <>
            <Group title={t("RetroAchievements")}>
              <AchievementsAccount notify={notify} />
            </Group>
            <Group title={t("Como jogar")}>
              <div className="setting-row">
                <div>
                  <strong>{t("Modo hardcore")}</strong>
                  <p>
                    {t(
                      "Conquistas contam no ranking principal do RetroAchievements, mas não dá para carregar estados salvos nem continuar de onde parou. Salvar estados continua funcionando. Partidas online jogam sempre em softcore.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Modo hardcore")}
                  on={settings.achievementsHardcore === true}
                  disabled={saving}
                  onToggle={() =>
                    void save({
                      achievementsHardcore:
                        settings.achievementsHardcore !== true,
                    })
                  }
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Onde aparecem")}</strong>
                  <p>
                    {t(
                      "Durante o jogo, cada conquista aparece num aviso na tela. Depois, a página do jogo mostra todas, com o seu progresso, e a página Conquistas reúne todos os seus jogos. Jogos de PS3 não têm conquistas.",
                    )}
                  </p>
                </div>
              </div>
            </Group>
          </>
        ) : section === "Downloads" ? (
          <>
            <Group title={t("Destino")}>
              <div className="setting-row setting-row-stack">
                <div>
                  <strong>{t("Pasta de downloads")}</strong>
                  <p>{t("Os jogos baixados são salvos e extraídos aqui.")}</p>
                </div>
                <div className="settings-path-field">
                  <input
                    aria-label={t("Pasta de downloads")}
                    value={settings.downloadDirectory}
                    placeholder={t("Nenhuma pasta escolhida")}
                    readOnly
                  />
                  <button
                    className="button secondary"
                    onClick={() =>
                      void bridge
                        .pickDownloadDirectory()
                        .then((path) => {
                          if (path) return save({ downloadDirectory: path });
                        })
                        .catch((e) => notify(failed(e)))
                    }
                  >
                    <Folder size={16} /> {t("Escolher pasta")}
                  </button>
                </div>
              </div>
            </Group>
            <Group title={t("Depois do download")}>
              <div className="setting-row">
                <div>
                  <strong>{t("Extrair jogos de PC ao baixar")}</strong>
                  <p>
                    {t(
                      "Quando o download termina, o jogo já fica pronto para instalar. Desligado, você escolhe Extrair em Downloads.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Extrair jogos de PC ao baixar")}
                  on={settings.autoExtract !== false}
                  onToggle={() =>
                    void save({ autoExtract: settings.autoExtract === false })
                  }
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>
                    {t("Apagar o arquivo compactado após extrair")}
                  </strong>
                  <p>
                    {t(
                      "Depois de extrair o jogo, remove o arquivo baixado e libera o espaço que ele ocupa.",
                    )}
                  </p>
                </div>
                <Switch
                  label={t("Apagar o arquivo compactado após extrair")}
                  on={settings.deleteArchives !== false}
                  onToggle={() =>
                    void save({
                      deleteArchives: settings.deleteArchives === false,
                    })
                  }
                />
              </div>
            </Group>
          </>
        ) : section === "Server" ? (
          <>
            <LibraryServerGuide />
            <Group title={t("Biblioteca compartilhada")}>
              <LibraryServerSettings notify={notify} Switch={Switch} />
            </Group>
            <Group title={t("Biblioteca de outro PC")}>
              <ConnectToLibrary notify={notify} />
            </Group>
          </>
        ) : section === "Appearance" ? (
          <>
            <Group title={t("Visual")}>
              <div className="setting-row setting-row-stack">
                <div>
                  <strong>{t("Tema")}</strong>
                  <p>{t("Escolha a aparência da interface.")}</p>
                </div>
                <Pictured
                  label={t("Tema")}
                  value={settings.theme}
                  onChoose={(theme) => void save({ theme })}
                  options={(["dark", "light"] as const).map((theme) => ({
                    value: theme,
                    label: theme === "dark" ? t("Escuro") : t("Claro"),
                    picture: (
                      <span className={`picture-app ${theme}`}>
                        <i />
                        <b />
                        <b />
                        <b />
                      </span>
                    ),
                  }))}
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Densidade da biblioteca")}</strong>
                  <p>
                    {t("Ajuste o tamanho dos jogos exibidos na biblioteca.")}
                  </p>
                </div>
                <select
                  aria-label={t("Densidade da biblioteca")}
                  value={settings.density}
                  onChange={(e) =>
                    void save({
                      density: e.target.value as AppSettings["density"],
                    })
                  }
                >
                  <option value="comfortable">{t("Confortável")}</option>
                  <option value="compact">{t("Compacta")}</option>
                </select>
              </div>
            </Group>
            <Group title={t("Movimento e som")}>
              {isTauri && (
                <div className="setting-row">
                  <div>
                    <strong>{t("O lince")}</strong>
                    <p>
                      {t(
                        "Ele fica na caminha, na barra de baixo, e lembra do que você jogou. Tudo fica neste computador.",
                      )}
                    </p>
                  </div>
                  {settings.companion !== "off" && (
                    <button
                      className="button outline"
                      onClick={() =>
                        dispatchEvent(new Event("lince-companion-wardrobe"))
                      }
                    >
                      {t("Camarim")}
                    </button>
                  )}
                  <Switch
                    label={t("O lince")}
                    on={settings.companion !== "off"}
                    onToggle={() =>
                      void save({
                        companion: settings.companion === "off" ? "bed" : "off",
                      })
                    }
                  />
                </div>
              )}
              <div className="setting-row">
                <div>
                  <strong>{t("Animações da interface")}</strong>
                  <p>{t("Transições curtas ao navegar e abrir menus.")}</p>
                </div>
                <Switch
                  label={t("Animações da interface")}
                  on={settings.animations}
                  onToggle={() =>
                    void save({ animations: !settings.animations })
                  }
                />
              </div>
              <div className="setting-row">
                <div>
                  <strong>{t("Sons de navegação")}</strong>
                  <p>{t("Sons curtos ao mover e escolher no modo console.")}</p>
                </div>
                <Switch
                  label={t("Sons de navegação")}
                  on={settings.navigationSounds !== false}
                  onToggle={() =>
                    void save({
                      navigationSounds: settings.navigationSounds === false,
                    })
                  }
                />
              </div>
            </Group>
            <AppearanceEditor notify={notify} />
          </>
        ) : (
          <>
            <Group title={t("Pastas do aplicativo")}>
              <p className="settings-group-note">
                {t(
                  "Seus dados ficam no seu computador. Os arquivos de jogos importados nunca são copiados nem alterados.",
                )}
              </p>
              {Object.entries(paths ?? {}).map(([key, value]) => (
                <div className="setting-row" key={key}>
                  <div>
                    <strong>{pathLabels[key] ?? key}</strong>
                    <code className="path-text">{value}</code>
                  </div>
                </div>
              ))}
            </Group>
          </>
        )}
      </div>
    </div>
  );
}
