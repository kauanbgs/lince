// The public arcade: every open kiosk, its one game and its line.
const $ = (id) => document.getElementById(id);
const CODE = /^[A-Z2-9]{6}$/;
// Game art comes only from the catalogs' image hosts (see worker.mjs).
const ART =
  /^https:\/\/images\.(?:launchbox-app\.com|igdb\.com)\/[A-Za-z0-9_./-]{1,200}$/;
const art = (value) =>
  typeof value === "string" && ART.test(value) ? value : "";
const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
/** The kiosk's game: rooms listed before kiosks served one game carry only titles. */
function gameOf(room) {
  const game =
    room.game && typeof room.game === "object"
      ? room.game
      : { title: Array.isArray(room.games) ? room.games[0] : "" };
  return {
    title: String(game.title ?? "").slice(0, 80) || "Jogo",
    art: art(game.background) || art(game.cover),
  };
}
function card(room) {
  const game = gameOf(room);
  const waiting = Number.isSafeInteger(room.waiting) ? room.waiting : 0;
  const minutes = Number.isSafeInteger(room.minutes) ? room.minutes : 0;
  const free = !room.playing;
  const item = element("li");
  const link = element("a", "arcade-card");
  link.href = `/arcade/${room.code}`;

  const artwork = element("div", "arcade-artwork");
  if (game.art) {
    const image = element("img");
    image.alt = "";
    image.decoding = "async";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = game.art;
    artwork.append(image);
  } else artwork.append(element("span", "", game.title));

  // Free or busy sits on the art, where the library shows the console.
  const state = element(
    "span",
    free ? "arcade-state free" : "arcade-state",
    free ? "Livre" : waiting ? `${waiting} na fila` : "Em jogo",
  );

  const content = element("div", "arcade-card-content");
  content.append(element("p", "arcade-card-title", game.title));
  const name = String(room.name ?? "").slice(0, 40);
  const host = String(room.host ?? "").slice(0, 40);
  const specifics = element("div", "arcade-card-specifics");
  if (name) specifics.append(element("span", "", name));
  if (host) specifics.append(element("span", "", `PC de ${host}`));
  if (minutes) specifics.append(element("span", "", `${minutes} min por vez`));
  content.append(specifics);

  link.append(artwork, state, content);
  link.setAttribute(
    "aria-label",
    `${game.title}, ${name}. ${
      free
        ? "Livre, jogue agora."
        : waiting
          ? `Em jogo, ${waiting} na fila.`
          : "Em jogo, fila vazia."
    }`,
  );
  item.append(link);
  return item;
}
/** The first kiosk, large: its art, its title and the button to play. */
function featured(room) {
  const game = gameOf(room);
  const waiting = Number.isSafeInteger(room.waiting) ? room.waiting : 0;
  const minutes = Number.isSafeInteger(room.minutes) ? room.minutes : 0;
  const free = !room.playing;
  const name = String(room.name ?? "").slice(0, 40);
  const host = String(room.host ?? "").slice(0, 40);
  const hero = element("div", "arcade-hero");
  if (game.art) {
    const image = element("img");
    image.alt = "";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = game.art;
    hero.append(image);
  }
  const content = element("div", "arcade-hero-content");
  content.append(
    element(
      "span",
      free ? "arcade-state free" : "arcade-state",
      free ? "Livre agora" : waiting ? `${waiting} na fila` : "Em jogo",
    ),
    element("h2", "", game.title),
    element(
      "p",
      "",
      [name, host && `no PC de ${host}`, minutes && `${minutes} min por vez`]
        .filter(Boolean)
        .join(", "),
    ),
  );
  const actions = element("div", "arcade-hero-actions");
  const play = element(
    "a",
    "button primary",
    free ? "Jogar agora" : "Entrar na fila",
  );
  play.href = `/arcade/${room.code}`;
  actions.append(play);
  // At worst the current turn just started and everyone ahead uses theirs.
  if (!free && minutes)
    actions.append(
      element("small", "", `Espera de até ${(waiting + 1) * minutes} min`),
    );
  content.append(actions);
  hero.append(content);
  return hero;
}
function summary(rooms) {
  const free = rooms.filter((room) => !room.playing).length;
  const open =
    rooms.length === 1
      ? "1 quiosque aberto"
      : `${rooms.length} quiosques abertos`;
  return free
    ? `${open}, ${free === 1 ? "1 livre" : `${free} livres`} agora.`
    : `${open}, todos em jogo agora.`;
}
async function load() {
  try {
    const response = await fetch("/api/arcade", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Não foi possível listar os quiosques.",
      );
    // Free kiosks first, then the shortest lines.
    const rooms = (Array.isArray(data.rooms) ? data.rooms : [])
      .filter((room) => room && CODE.test(room.code))
      .sort(
        (a, b) =>
          Number(Boolean(a.playing)) - Number(Boolean(b.playing)) ||
          (Number(a.waiting) || 0) - (Number(b.waiting) || 0),
      );
    const [first, ...rest] = rooms;
    $("arcade-featured").replaceChildren(...(first ? [featured(first)] : []));
    $("arcade-featured").hidden = !first;
    for (const [id, list] of [
      ["arcade-free", rest.filter((room) => !room.playing)],
      ["arcade-busy", rest.filter((room) => room.playing)],
    ]) {
      $(id)
        .querySelector("ul")
        .replaceChildren(...list.map(card));
      $(id).hidden = !list.length;
    }
    $("arcade-status").textContent = rooms.length ? summary(rooms) : "";
    $("arcade-status").hidden = !rooms.length;
    $("arcade-empty").hidden = rooms.length > 0;
  } catch (error) {
    $("arcade-status").hidden = false;
    $("arcade-status").textContent = error.message;
  }
}
// The first visit opens how the arcade works; Como funciona opens it again.
const introKey = "lince-arcade-intro";
$("arcade-help").addEventListener("click", () => $("arcade-intro").showModal());
$("arcade-intro").addEventListener("close", () => {
  try {
    localStorage.setItem(introKey, "1");
  } catch {}
});
try {
  if (!localStorage.getItem(introKey)) $("arcade-intro").showModal();
} catch {}
// Entering a kiosk first invites the visitor to an account. Agora não goes
// on and is not asked again in this tab; Criar conta opens the account in a
// new tab, goes on here too, and is never asked again.
const accountKey = "lince-arcade-account";
const asked = () => {
  try {
    return (
      localStorage.getItem(accountKey) === "created" ||
      sessionStorage.getItem(accountKey) === "skipped"
    );
  } catch {
    return false;
  }
};
let pendingKiosk = "";
const enterKiosk = () => {
  const href = pendingKiosk;
  pendingKiosk = "";
  $("arcade-account").close();
  if (href) window.location.assign(href);
};
document.querySelector("main").addEventListener("click", (event) => {
  const link = event.target.closest?.('a[href^="/arcade/"]');
  if (
    !link ||
    asked() ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  pendingKiosk = link.getAttribute("href");
  $("arcade-account").showModal();
});
$("arcade-account-skip").addEventListener("click", () => {
  try {
    sessionStorage.setItem(accountKey, "skipped");
  } catch {}
  enterKiosk();
});
$("arcade-account-create").addEventListener("click", () => {
  try {
    localStorage.setItem(accountKey, "created");
  } catch {}
  // The new tab opens first; this one goes on to the kiosk.
  setTimeout(enterKiosk, 0);
});
// Esc closes the invitation and leaves the visitor on the arcade.
$("arcade-account").addEventListener("close", () => {
  pendingKiosk = "";
});
void load();
setInterval(() => {
  if (!document.hidden) void load();
}, 15000);
