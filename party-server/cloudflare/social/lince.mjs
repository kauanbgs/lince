// The official Lince account.
//
// It is not a row in `users`: nobody can sign in as it, so there is no mailbox
// or password to lose. The admin panel writes its notices, and every player
// reads them as a conversation with Lince that takes no replies.
import { AccountError } from "./http.mjs";
import { friendPrefix } from "./friend-code.mjs";

/** The apps know this id too (src/services/social.ts). */
export const LINCE_ID = "00000000-0000-4000-8000-00006c696e63";
/** Its picture's key: /media/<key> serves public/lince-avatar.webp. */
export const LINCE_AVATAR = "6c696e636500000000000000000000a1";
const CREATED = Date.UTC(2026, 0, 1);

export const linceView = () => ({
  id: LINCE_ID,
  displayName: "Lince",
  friendCode: "lince#0000",
  avatar: 12,
  avatarImage: `/media/${LINCE_AVATAR}`,
  verified: true,
});
const look = {
  username: "lince",
  bio: "Conta oficial do Lince. Os avisos chegam por aqui.",
  theme: "classic",
  backgroundImage: null,
};
/** Its profile in the app. */
export const linceProfile = () => ({
  ...linceView(),
  relationship: "none",
  isSelf: false,
  createdAt: CREATED,
  ...look,
  historyVisible: false,
  recentGames: [],
  presence: { status: "offline", playing: null, party: null },
});
/** Its public page, lincee.site/profile/lince. */
export const lincePublicProfile = () => {
  const { id: _, ...view } = linceView();
  return {
    ...view,
    createdAt: CREATED,
    ...look,
    historyVisible: false,
    recentGames: [],
    achievements: null,
  };
};
/** Names that would pass for the official account. */
export const reservedName = (name) =>
  /^(lince|linceoficial|oficiallince|equipelince|suportelince|lincesuporte|lincelauncher|linceadmin|adminlince)$/.test(
    friendPrefix(name),
  );
export const noReplies = () =>
  new AccountError(403, "A conta oficial do Lince só envia avisos.");
