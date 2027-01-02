import type { Language } from "../../../shared/languages";

/** A paragraph, a bulleted list, numbered steps or a block of code. */
export type Block = string | { list: string[] } | { steps: string[] } | { code: string };

export interface GuideText {
  /** The page's folder inside the language's own: how-to-..., como-... */
  slug: string;
  title: string;
  description: string;
  h1: string;
  lede: string;
  sections: [heading: string, blocks: Block[]][];
  faq: [string, string][];
}

export interface Guide {
  id: string;
  /** The free tool the page opens with (tools.ts), if any. */
  tool?: "cue" | "gamepad" | "rom";
  text: Record<Language, GuideText>;
}
