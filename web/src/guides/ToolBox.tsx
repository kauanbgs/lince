// A tool's markup. tools/*.js, inlined after it, makes it work.
import type { Language } from "../../../shared/languages";
import { labels, toolData } from "./toolText";
import type { Guide } from "./types";

export function ToolBox({
  tool,
  language,
  root,
}: {
  tool: NonNullable<Guide["tool"]>;
  language: Language;
  root: string;
}) {
  const label = labels[language][tool];
  const data = JSON.stringify(toolData(tool, language, root));
  return (
    <div id="tool" className="cp-tool" data-text={data}>
      <noscript>{label.noScript}</noscript>
      {tool !== "gamepad" && (
        <label className="cp-drop">
          <input type="file" multiple={tool === "cue"} accept={tool === "cue" ? ".bin,.img" : undefined} />
          <span className="download">{label.choose}</span>
          <span>{label.drop}</span>
        </label>
      )}
      <p data-status="" role="status" className="cp-status" />
      {tool === "cue" && (
        <>
          <pre data-output="" hidden />
          <a data-download="" className="download" hidden>
            {label.download}
          </a>
        </>
      )}
      {tool === "rom" && (
        <div data-result="" hidden>
          <p data-name="" className="cp-answer" />
          <p data-advice="" />
          <a data-link="" hidden />
        </div>
      )}
      {tool === "gamepad" && (
        <div data-panel="" hidden>
          <select data-picker="" aria-label={label.picker} hidden />
          <div data-sticks="" className="cp-sticks" />
          <div data-buttons="" className="cp-buttons" />
          <button data-vibrate="" type="button" className="download" hidden>
            {label.vibrate}
          </button>
          <p data-note="" role="status" className="cp-note" />
        </div>
      )}
    </div>
  );
}
