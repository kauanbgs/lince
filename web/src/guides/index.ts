import type { Language } from "../../../shared/languages";
import { folders } from "../consoles/ConsolePage";
import { fileGuides } from "./files";
import { playGuides } from "./play";
import { toolPages } from "./toolPages";
import type { Guide } from "./types";

/** Every page, tools first, in the order the index shows them. */
export const guides: Guide[] = [...toolPages, ...playGuides, ...fileGuides];

/** The page's address from the site's root, such as pt/bios-do-ps2/. */
export const guidePath = (language: Language, guide: Guide) =>
  `${folders[language]}${guide.text[language].slug}/`;
