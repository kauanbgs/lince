import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Folder } from "lucide-react";
import { t } from "../../i18n";
import { bridge, isDesktop, isRemote } from "../../services/bridge";
import { failed } from "../../utils/notice";

/**
 * Where downloads are saved. `children`, the releases to pick from, only show
 * once a folder is chosen: Lince never picks one by itself.
 */
export function DownloadFolder({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: bridge.settings,
  });
  const [error, setError] = useState("");
  if (!isDesktop) return children;
  if (!settings) return null;
  const folder = settings.downloadDirectory?.trim();
  const choose = async () => {
    setError("");
    try {
      const downloadDirectory = await bridge.pickDownloadDirectory();
      if (!downloadDirectory) return;
      const next = { ...(await bridge.settings()), downloadDirectory };
      await bridge.saveSettings(next);
      queryClient.setQueryData(["settings"], next);
    } catch (e) {
      setError(failed(e));
    }
  };
  return (
    <>
      <div className={folder ? "download-folder" : "download-folder is-empty"}>
        <Folder size={folder ? 18 : 26} />
        <div>
          <strong>
            {folder ? t("Salvar em") : t("Onde salvar os seus jogos?")}
          </strong>
          <span>
            {folder ||
              (isRemote
                ? t(
                    "Escolha a pasta de downloads no computador, em Configurações, Downloads.",
                  )
                : t(
                    "Escolha uma pasta para começar a baixar. Ela vale para os próximos downloads, e você pode trocar quando quiser.",
                  ))}
          </span>
        </div>
        {!isRemote && (
          <button
            type="button"
            className={folder ? "button secondary" : "button primary"}
            onClick={() => void choose()}
          >
            {folder ? t("Trocar") : t("Escolher pasta")}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {folder && children}
    </>
  );
}
