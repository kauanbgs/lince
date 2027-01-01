const $ = (id) => document.getElementById(id);
// A friend opens /party/ROOM with a ticket in the fragment. A host's guest
// link is just /CODE: six characters the server maps to the room.
const address = /^\/(?:party\/([A-Z2-9]{6})|([A-HJ-NP-Z2-9]{6}))$/.exec(
  location.pathname,
);
// A kiosk is /arcade/ROOM: anyone with a name joins its line, one player at a time.
const kioskRoom =
  /^\/arcade\/([A-Z2-9]{6})$/.exec(location.pathname)?.[1] || "";
let room = address?.[1] || kioskRoom || undefined;
let inviteRoom = room;
let kiosk = null,
  turnEnds = 0,
  turnTimer;
const linkCode = address?.[2] || "";
let friendInvite =
  typeof location.hash === "string" &&
  /^#t=[A-Za-z0-9_-]+\.[a-f0-9]{64}$/.test(location.hash) &&
  location.hash.length <= 2051
    ? location.hash.slice(3)
    : "";
// Remove the bearer capability from browser history before opening any connection.
if (location.hash || linkCode)
  history.replaceState(null, "", linkCode ? "/" : location.pathname);
// A host's guest link opens one seat without an account. This tab keeps the
// link (and, once claimed, the proof that it claimed it) so a reload rejoins.
const visitKey = "lince-party-guest";
function remember(visit) {
  try {
    if (visit) sessionStorage.setItem(visitKey, JSON.stringify(visit));
    else sessionStorage.removeItem(visitKey);
  } catch {}
}
let visit = null;
if (!friendInvite && !kioskRoom) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(visitKey) || "null");
    if (
      saved &&
      /^[A-HJ-NP-Z2-9]{6}$/.test(saved.token) &&
      /^[A-Z2-9]{6}$/.test(saved.room) &&
      (linkCode ? saved.token === linkCode : saved.room === room)
    )
      visit = saved;
  } catch {}
  // A link this tab has not claimed yet: the server says which room it is for.
  if (linkCode && !visit) visit = { token: linkCode };
  if (visit?.room) {
    room = inviteRoom = visit.room;
    if (linkCode) history.replaceState(null, "", "/party/" + room);
  }
}
// Otherwise Party is not anonymous: guests arrive from the Lince friends
// panel with a single-use ticket from their account.
const viaApp =
  "Abra o Lince, vá em Amigos e clique em Entrar no Party do seu amigo.";
$("name").required = false;
$("room-code").required = false;
const kioskNameKey = "lince-arcade-name";
if (kioskRoom) {
  document.title = "Lince Arcade";
  document.body.classList.add("kiosk");
  document.querySelector(".brand").href = "/arcade";
  // Back to every kiosk, from the line or from a turn, as in the app.
  $("arcade-back").hidden = false;
  $("kiosk-steps").hidden = false;
  // Strangers play one at a time: no chat, reactions or voice.
  $("chat-open").hidden = true;
  $("chat").hidden = true;
  kioskStep(1);
  document.querySelector(".brand span").textContent = "Arcade";
  $("title").textContent = "Entre na fila.";
  // The title and its line sit on the game's art, as on a game page.
  $("kiosk-hero").querySelector("div").append($("title"), $("lead"));
  $("kiosk-hero").hidden = false;
  $("lead").textContent =
    "O jogo roda no PC de quem abriu o quiosque e você joga pelo navegador, sem conta e sem instalar nada.";
  $("name").placeholder = "Como vão te chamar na fila";
  document.querySelector('label[for="name"]').textContent = "Seu nome";
  $("name-field").hidden = false;
  $("name").required = true;
  try {
    $("name").value = localStorage.getItem(kioskNameKey) || "";
  } catch {}
  $("join").textContent = "Entrar na fila";
  $("connection").textContent = "Quiosque";
  $("get-app").hidden = false;
  void showKioskInfo();
} else if (visit) {
  $("lead").textContent =
    "Você foi convidado para jogar pelo navegador. Não precisa de conta nem de instalar nada.";
  $("name-field").hidden = false;
  $("name").required = true;
  $("name").value = visit.name || "";
  $("join").textContent = "Entrar na partida";
  $("get-app").hidden = false;
  if (!visit.room) {
    $("join").disabled = true;
    $("status").textContent = "Abrindo o convite…";
    void fetch("/api/guest-link/" + visit.token)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !/^[A-Z2-9]{6}$/.test(data.room))
          throw new Error(
            typeof data.error === "string"
              ? data.error
              : "Não foi possível abrir o convite.",
          );
        room = inviteRoom = data.room;
        $("room-code").value = room;
        remember((visit = { ...visit, room }));
        history.replaceState(null, "", "/party/" + room);
        if (window.isSecureContext && window.RTCPeerConnection) {
          $("join").disabled = false;
          $("status").textContent = "";
        }
      })
      .catch((error) => {
        visit = null;
        remember(null);
        $("join").disabled = true;
        $("status").textContent = error.message;
      });
  }
} else if (!friendInvite) {
  $("join").disabled = true;
  $("status").textContent = viaApp;
}
$("get-app-close").addEventListener("click", () => {
  $("get-app").hidden = true;
});
$("room-code").value = room || "";
let socket,
  pc,
  channel,
  player,
  seq = 0,
  joined = false;
let heartbeat;
let voice, voiceOut, microphone;
// The room relays quick reactions (older servers do not).
let live = false;
// Quick reactions: the room relays only these ids, never free text.
const REACTIONS = {
  clap: "👏",
  laugh: "😂",
  fire: "🔥",
  heart: "❤️",
  wow: "😮",
  like: "👍",
};
const reactionIds = Object.keys(REACTIONS);
const held = new Map(),
  candidates = [];
const status = (text) => {
  $("status").textContent = text;
};
const send = (value) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value));
};
function clearInput() {
  held.clear();
  document
    .querySelectorAll(".pressed")
    .forEach((el) => el.classList.remove("pressed"));
  input(true);
}
// The guest doesn't know the console, so WASD moves the left stick and the
// D-pad at once; the PC drops the D-pad in games that move with the stick.
function pressKey(state, key) {
  const push = key - 16;
  if (push < 0) return { ...state, buttons: state.buttons | (1 << key) };
  const axes = [...state.axes];
  axes[push >> 1] += push & 1 ? 32767 : -32767;
  const dpad = push < 4 ? 1 << [6, 7, 4, 5][push] : 0;
  return { buttons: state.buttons | dpad, axes };
}
function reading(clear) {
  let buttons = 0,
    axes = [0, 0, 0, 0];
  if (!clear && !document.hidden && document.hasFocus()) {
    for (const key of held.values())
      ({ buttons, axes } = pressKey({ buttons, axes }, key));
    const pad = [...(navigator.getGamepads?.() || [])].find(
      (pad) => pad?.mapping === "standard",
    );
    if (pad) {
      // By position, as the phone page and the PC's runtime read a pad: the
      // bottom button (✕ on PlayStation) is RetroPad B, which PS3 games see as ✕.
      [0, 8, 1, 9, 10, 11, 12, 13, 2, 3, 14, 15, 4, 5, 6, 7].forEach(
        (bit, index) => {
          if (pad.buttons[index]?.pressed) buttons |= 1 << bit;
        },
      );
      axes = axes.map(
        (key, i) =>
          key ||
          Math.round(Math.max(-1, Math.min(1, pad.axes[i] || 0)) * 32767),
      );
    }
  }
  return { buttons, axes };
}
let lastSent = "";
function input(clear = false) {
  if (channel?.readyState !== "open" || channel.bufferedAmount > 4096) return;
  const state = reading(clear);
  lastSent = JSON.stringify(state);
  channel.send(JSON.stringify({ seq: seq++, ...state }));
}
// The timer repeats the held state in case a packet is lost. A controller is
// also read every display frame and sent the moment it changes, instead of
// waiting up to 33 ms for the next repeat.
const inputTimer = setInterval(() => input(), 33);
function pollPad() {
  if (
    channel?.readyState === "open" &&
    JSON.stringify(reading()) !== lastSent
  ) {
    if (reading().buttons) closeTurnIntro();
    input();
  }
  showPad();
  requestAnimationFrame(pollPad);
}
let padNote = "";
/** Tells the guest whether their controller plays: the browser may not see
 * it, may not know its buttons, or this page may not have focus. */
function showPad() {
  const pads = [...(navigator.getGamepads?.() || [])].filter(Boolean);
  const pad = pads.find((pad) => pad.mapping === "standard");
  const note = !pads.length
    ? "Controle USB ou Bluetooth também funciona em navegadores compatíveis. Conecte e pressione um botão."
    : !pad
      ? "Este navegador não reconhece os botões do seu controle. Tente o Chrome ou o Edge, ou jogue pelo teclado."
      : !document.hasFocus()
        ? "Controle pausado: clique nesta página para ele voltar a jogar."
        : `Controle pronto: ${(pad.id || "").replace(/\s*\(.*$/, "") || "conectado"}.`;
  if (note !== padNote) $("pad-note").textContent = padNote = note;
}
if (typeof requestAnimationFrame === "function") requestAnimationFrame(pollPad);
/** `final` is the room's own answer; a dropped connection is not. */
function ended(message, final = false) {
  clearInterval(heartbeat);
  joined = false;
  clearInput();
  channel?.close();
  pc?.close();
  socket?.close();
  closeMicrophone();
  voiceOut?.pause();
  voiceOut = voice = undefined;
  $("mic").hidden = true;
  $("react").hidden = true;
  $("reactions").hidden = true;
  $("speakers").hidden = true;
  $("speakers").textContent = "";
  $("react-float").textContent = "";
  $("screen").srcObject = null;
  // The room's chat ends with it.
  chatLines.length = 0;
  $("chat-form").hidden = true;
  $("chat-lines").textContent = "";
  $("chat").classList.remove("open");
  $("stage").hidden = true;
  $("lobby").hidden = false;
  $("connection").textContent = "Conexão encerrada";
  clearInterval(turnTimer);
  turnEnds = 0;
  if (kioskRoom) {
    // A kiosk takes the same name back into the end of its line.
    showTicket(0);
    kioskStep(1);
    $("turn-intro").hidden = true;
    $("join").disabled = false;
    $("name").disabled = false;
    $("join").textContent = "Entrar na fila de novo";
    status(message);
  } else if (visit && !final) {
    // The claimed link still holds the seat: the same tab can come back.
    $("join").disabled = false;
    $("name").disabled = false;
    $("join").textContent = "Entrar novamente";
    status(message);
  } else if (visit) {
    visit = null;
    remember(null);
    $("join").disabled = true;
    status(message);
  } else {
    // A ticket works once; joining again needs a new one from the app.
    $("join").disabled = true;
    status(`${message} ${viaApp}`);
  }
  if (document.fullscreenElement) void document.exitFullscreen();
}
if (!window.isSecureContext || !window.RTCPeerConnection) {
  status("Abra o convite em um navegador atualizado usando HTTPS.");
  $("join").disabled = true;
}
$("join-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (
    joined ||
    (!friendInvite && !visit?.room && !kioskRoom) ||
    room !== inviteRoom
  )
    return;
  if (!window.isSecureContext || !window.RTCPeerConnection) return;
  const named = Boolean(visit || kioskRoom);
  const name = named ? $("name").value.trim().slice(0, 24) : "";
  if (named && !name) {
    status("Digite seu nome para entrar.");
    $("name").focus();
    return;
  }
  if (visit) remember((visit = { ...visit, name }));
  if (kioskRoom)
    try {
      localStorage.setItem(kioskNameKey, name);
    } catch {}
  history.replaceState(null, "", `/${kioskRoom ? "arcade" : "party"}/${room}`);
  joined = true;
  candidates.length = 0;
  $("join").disabled = true;
  $("name").disabled = true;
  $("room-code").disabled = true;
  status("Conectando à sala…");
  const url = new URL("/signal", location.href);
  url.searchParams.set("room", room);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(url);
  const thisSocket = socket;
  const timer = setTimeout(() => {
    if (thisSocket.readyState !== WebSocket.OPEN && joined)
      ended("A sala não respondeu. Confira sua conexão e tente novamente.");
  }, 15000);
  socket.onopen = () => {
    clearTimeout(timer);
    if (kioskRoom) send({ type: "join", room, name, kiosk: true });
    else if (visit)
      send({
        type: "join",
        room,
        name,
        guest: visit.token,
        ...(visit.resume ? { resume: visit.resume } : {}),
      });
    // A friend's name comes from the account on the server, not this page.
    else send({ type: "join", room, invite: friendInvite });
    friendInvite = "";
    heartbeat = setInterval(() => {
      if (thisSocket.readyState === WebSocket.OPEN) thisSocket.send("ping");
    }, 20000);
  };
  socket.onclose = () => {
    clearTimeout(timer);
    if (joined && socket === thisSocket)
      ended("Você desconectou. Entre novamente para pedir seu lugar na sala.");
  };
  socket.onmessage = (event) => {
    if (event.data === "pong") return;
    void receive(JSON.parse(event.data)).catch(() =>
      ended(
        "Não foi possível conectar a partida. Peça ao anfitrião para conferir a conexão e tente novamente.",
      ),
    );
  };
});
function showReaction(m) {
  if (!Object.hasOwn(REACTIONS, m.reaction)) return;
  const pop = document.createElement("span");
  pop.className = "reaction-pop";
  pop.style.left = `${8 + Math.floor(Math.random() * 70)}%`;
  const emoji = document.createElement("span");
  emoji.className = "reaction-emoji";
  emoji.textContent = REACTIONS[m.reaction];
  const who = document.createElement("small");
  who.textContent = String(m.name ?? "").slice(0, 64);
  pop.append(emoji, who);
  $("react-float").append(pop);
  setTimeout(() => pop.remove(), 3300);
}
/** The host says who is talking; they show as marks over the game. */
function showSpeakers(raw) {
  try {
    const m = JSON.parse(raw);
    if (m.type !== "voice" || !Array.isArray(m.speaking)) return;
    const list = $("speakers");
    list.textContent = "";
    for (const speaker of m.speaking.slice(0, 4)) {
      const item = document.createElement("li");
      const mark = document.createElement("span");
      mark.className = "speaking-mark";
      mark.textContent = `J${Number(speaker.player)}`;
      item.append(mark, String(speaker.name ?? "").slice(0, 80));
      list.append(item);
    }
    list.hidden = list.children.length === 0;
  } catch {
    /* Ignore a malformed message from the host. */
  }
}
function react(id) {
  if (joined && !$("stage").hidden) send({ type: "reaction", reaction: id });
}
async function receive(m) {
  if (m.type === "chat" && typeof m.text === "string") {
    addChat({ name: String(m.name), player: Number(m.player), text: m.text });
    return;
  }
  if (m.type === "reaction") {
    showReaction(m);
    return;
  }
  if (m.type === "seat" && [2, 3, 4].includes(m.player)) {
    // The host moved this seat; the controller follows on its own.
    player = m.player;
    if (!$("stage").hidden)
      $("player").textContent = `J${player} · Você está na partida`;
    return;
  }
  if (m.type === "chat-error") {
    addChat({ text: String(m.message) });
    return;
  }
  if (m.type === "kiosk" && Array.isArray(m.games)) {
    kiosk = {
      name: String(m.name ?? "").slice(0, 40),
      minutes: Number(m.minutes) || 0,
      game: m.games[0] ?? null,
    };
    showKioskGame(kiosk.game);
    showTurnLength(kiosk.minutes);
    return;
  }
  if (m.type === "queue" && Number.isInteger(m.position)) {
    showTicket(m.position);
    return;
  }
  if (m.type === "kiosk-status") {
    showKioskStatus(m);
    return;
  }
  if (m.type === "waiting") {
    status("Seu amigo recebeu o pedido. Aguarde ele aceitar sua entrada.");
    $("connection").textContent = "Aguardando o anfitrião";
  }
  if (m.type === "error" || m.type === "ended") {
    ended(m.message, true);
    return;
  }
  if (m.type === "accepted") {
    player = m.player;
    live = m.live === true;
    if (visit && typeof m.resume === "string")
      remember((visit = { ...visit, resume: m.resume }));
    if (kioskRoom) {
      showTicket(0);
      kioskStep(3);
      if (document.hidden) document.title = `É a sua vez! ${pageTitle()}`;
    }
    if (kioskRoom && Number.isSafeInteger(m.ends)) {
      turnEnds = m.ends;
      clearInterval(turnTimer);
      turnTimer = setInterval(showTurn, 1000);
    }
    status(
      kioskRoom
        ? "Chegou a sua vez! Conectando imagem e som…"
        : `Seu lugar é J${player}. Conectando imagem e som…`,
    );
    pc = new RTCPeerConnection({
      iceServers: m.iceServers,
      iceTransportPolicy: m.policy === "all" ? "all" : "relay",
    });
    pc.onicecandidate = (event) => {
      if (event.candidate)
        send({
          type: "signal",
          signal: { type: "candidate", candidate: event.candidate.toJSON() },
        });
    };
    pc.ondatachannel = (event) => {
      channel = event.channel;
      channel.onopen = () => input(true);
      channel.onmessage = (message) => showSpeakers(message.data);
    };
    const tracks = new MediaStream();
    pc.ontrack = (event) => {
      // The other people's voices play apart from the game's picture and sound.
      if (event.transceiver && event.transceiver === voiceLine()) {
        voiceOut?.pause();
        voiceOut = new Audio();
        voiceOut.autoplay = true;
        voiceOut.srcObject = new MediaStream([event.track]);
        void voiceOut.play().catch(() => {});
        return;
      }
      // Play as soon as media decodes: the browser's default buffer suits
      // calls, not a game being played. Sound too, or lip sync would hold
      // the picture back to match it.
      try {
        if ("jitterBufferTarget" in event.receiver)
          event.receiver.jitterBufferTarget = 0;
        else if ("playoutDelayHint" in event.receiver)
          event.receiver.playoutDelayHint = 0;
      } catch {}
      tracks.addTrack(event.track);
      $("screen").srcObject = tracks;
      void activate();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        $("lobby").hidden = true;
        $("stage").hidden = false;
        $("react").hidden = !live || Boolean(kioskRoom);
        $("player").textContent = `J${player} · Você está na partida`;
        $("connection").textContent = "Conectado à Party";
        if (kioskRoom) {
          showTurn();
          $("turn-intro").hidden = false;
          $("turn-intro-close").focus();
        }
        void activate();
      }
      if (pc.connectionState === "disconnected") {
        clearInput();
        $("connection").textContent = "Tentando recuperar a conexão…";
      }
      if (pc.connectionState === "failed")
        ended(
          "A conexão não foi estabelecida. Tente entrar novamente em alguns instantes.",
        );
    };
  }
  if (m.type === "signal" && pc) {
    const signal = m.signal;
    if (signal.type === "offer") {
      await pc.setRemoteDescription(signal.sdp);
      // Answering "send and receive" lets the microphone start later without
      // negotiating again.
      voice = kioskRoom ? undefined : voiceLine();
      if (voice) {
        voice.direction = "sendrecv";
        $("mic").hidden = false;
      }
      for (const candidate of candidates.splice(0))
        await pc.addIceCandidate(candidate);
      await pc.setLocalDescription(await pc.createAnswer());
      send({
        type: "signal",
        signal: { type: "answer", sdp: pc.localDescription },
      });
    } else if (signal.type === "candidate") {
      if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
      else candidates.push(signal.candidate);
    }
  }
}
// Game art comes only from the catalogs' image hosts (see worker.mjs).
const ART =
  /^https:\/\/images\.(?:launchbox-app\.com|igdb\.com)\/[A-Za-z0-9_./-]{1,200}$/;
const art = (value) =>
  typeof value === "string" && ART.test(value) ? value : "";
/** The kiosk's one game: its title on its art. */
function showKioskGame(game) {
  const title = String(game?.title ?? "").slice(0, 80);
  if (!title) return;
  $("title").textContent = title;
  document.title = `${title} no Lince Arcade`;
  const backdrop = art(game.background) || art(game.cover);
  const image = $("kiosk-hero").querySelector("img");
  if (backdrop && image.getAttribute("src") !== backdrop) {
    image.onerror = () => (image.hidden = true);
    image.src = backdrop;
  }
  image.hidden = !backdrop;
}
/** What a kiosk's arcade listing says before joining: its game, its name,
 * whose PC it is and whether it is free. */
async function showKioskInfo() {
  try {
    const response = await fetch("/api/arcade", { cache: "no-store" });
    const data = await response.json();
    const info = (Array.isArray(data.rooms) ? data.rooms : []).find(
      (entry) => entry?.code === kioskRoom,
    );
    if (!info || joined) return;
    const name = String(info.name ?? "").slice(0, 40);
    const host = String(info.host ?? "").slice(0, 40);
    // Rooms listed before kiosks served one game carry only titles.
    showKioskGame(
      info.game ??
        (Array.isArray(info.games) ? { title: info.games[0] } : null),
    );
    const place = name && host ? `${name}, no PC de ${host}.` : name || "";
    $("lead").textContent =
      `${place} Você joga pelo navegador, sem conta e sem instalar nada.`.trim();
    const waiting = Number.isSafeInteger(info.waiting) ? info.waiting : 0;
    const minutes = Number.isSafeInteger(info.minutes) ? info.minutes : 0;
    const state = $("kiosk-state");
    state.hidden = false;
    state.classList.toggle("free", !info.playing);
    state.textContent = !info.playing
      ? "Livre agora: você joga assim que entrar."
      : waiting
        ? `Alguém está jogando e ${waiting === 1 ? "1 pessoa espera" : `${waiting} pessoas esperam`} na fila.`
        : "Alguém está jogando. Você seria o próximo.";
    if (!info.playing) $("join").textContent = "Jogar agora";
    if (minutes) kiosk = { ...(kiosk ?? { game: null }), minutes };
    showTurnLength(minutes);
  } catch {}
}
/** Where the visitor is in a kiosk: 1 joining, 2 in line, 3 playing. */
function kioskStep(step) {
  $("kiosk-steps")
    .querySelectorAll("li")
    .forEach((item, index) => {
      item.classList.toggle("done", index + 1 < step);
      if (index + 1 === step) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
}
/** The turn's length, in the last step and in the start of a turn. */
function showTurnLength(minutes) {
  if (!minutes) return;
  $("kiosk-step-play").textContent =
    `O jogo abre sozinho e você joga por ${minutes} min, com controle, teclado ou os botões na tela.`;
  $("turn-intro-time").textContent =
    `Você tem ${minutes} min. O tempo que falta aparece no topo.`;
}
// A turn can start while the tab is in the background: its title says so.
const pageTitle = () => document.title.replace(/^É a sua vez! /, "");
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = pageTitle();
});
/** The controls, once a turn starts; the first button pressed closes them. */
function closeTurnIntro() {
  if ($("turn-intro").hidden) return;
  $("turn-intro").hidden = true;
  $("screen").focus?.();
}
$("turn-intro-close").addEventListener("click", closeTurnIntro);
/** The visitor's place in line, as a numbered ticket; 0 puts it away. */
function showTicket(position) {
  const waiting = position > 0;
  if (kioskRoom && waiting) kioskStep(2);
  $("queue-ticket").hidden = !waiting;
  $("kiosk-state").hidden = true;
  $("name-field").hidden = waiting;
  $("join").hidden = waiting;
  if (!waiting) return;
  $("queue-number").textContent = String(position);
  const minutes = kiosk?.minutes || 0;
  $("queue-wait").textContent =
    position === 1
      ? `Você é o próximo.${minutes ? ` Sua vez começa em até ${minutes} min.` : ""} Deixe esta aba aberta.`
      : `${position - 1 === 1 ? "1 pessoa" : `${position - 1} pessoas`} na sua frente.${minutes ? ` Sua vez começa em até ${position * minutes} min.` : ""} Deixe esta aba aberta.`;
  status("");
  $("connection").textContent = kiosk?.name
    ? `Na fila de ${kiosk.name}`
    : "Na fila";
}
$("queue-leave").addEventListener("click", () => ended("Você saiu da fila."));
/** The time left in a kiosk turn, in the stage bar. */
function showTurn() {
  if (!turnEnds || $("stage").hidden) return;
  const left = Math.max(0, Math.round((turnEnds - Date.now()) / 1000));
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  $("player").textContent = `Sua vez · ${clock}`;
}
/** What the host's PC is doing with the kiosk's game. */
function showKioskStatus(m) {
  const title = String(kiosk?.game?.title || "O jogo");
  if (m.state === "starting") $("connection").textContent = `Abrindo ${title}…`;
  else if (m.state === "playing") {
    $("connection").textContent = kiosk?.name || "Quiosque";
    addChat({ text: `${title} está aberto. Bom jogo!` });
  } else if (m.state === "error")
    addChat({
      text:
        typeof m.message === "string"
          ? m.message
          : `Não foi possível abrir ${title}.`,
    });
}
async function activate() {
  try {
    await $("screen").play();
    $("play").hidden = true;
  } catch {
    $("play").hidden = false;
  }
}
$("play").onclick = activate;
// The host's offer carries a second audio line after the game's sound: voices.
function voiceLine() {
  const lines = pc
    .getTransceivers()
    .filter(
      (line) => (line.receiver?.track ?? line.sender?.track)?.kind === "audio",
    );
  return lines.length >= 2 ? lines[1] : undefined;
}
function closeMicrophone() {
  microphone?.stop();
  microphone = undefined;
  $("mic").textContent = "Ligar microfone";
}
$("mic").onclick = async () => {
  if (!voice) return;
  try {
    if (microphone) {
      closeMicrophone();
      await voice.sender.replaceTrack(null);
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });
    microphone = stream.getAudioTracks()[0];
    await voice.sender.replaceTrack(microphone);
    $("mic").textContent = "Microfone ligado";
  } catch (cause) {
    closeMicrophone();
    $("connection").textContent =
      cause?.name === "NotAllowedError"
        ? "O microfone está bloqueado. Libere o acesso no navegador."
        : cause?.name === "NotFoundError"
          ? "Nenhum microfone foi encontrado neste aparelho."
          : "Não foi possível abrir o microfone.";
  }
};
$("react").onclick = () => {
  $("reactions").hidden = !$("reactions").hidden;
};
for (const button of document.querySelectorAll("[data-reaction]"))
  button.addEventListener("click", () => react(button.dataset.reaction));
$("leave").onclick = () =>
  ended("Você saiu da partida. Pode pedir para entrar novamente.");
$("fullscreen").onclick = () => {
  void (
    document.fullscreenElement
      ? document.exitFullscreen()
      : $("stage").requestFullscreen()
  ).catch(() => {
    $("connection").textContent = "Tela cheia indisponível neste navegador";
  });
};
// RetroPad bits; from 16 on they push a stick (see pressKey). The app's guest
// has the same table in src/features/party/partyInput.ts.
const keys = {
  KeyA: 16,
  KeyD: 17,
  KeyW: 18,
  KeyS: 19,
  KeyV: 20,
  KeyN: 21,
  KeyG: 22,
  KeyB: 23,
  ArrowUp: 4,
  ArrowDown: 5,
  ArrowLeft: 6,
  ArrowRight: 7,
  KeyK: 0,
  KeyL: 8,
  KeyJ: 1,
  KeyI: 9,
  Enter: 3,
  Backspace: 2,
  KeyQ: 10,
  KeyE: 11,
  KeyU: 12,
  KeyO: 13,
  KeyF: 14,
  KeyH: 15,
};
// A temporary chat: the room relays it to the seated players and keeps nothing.
const chatLines = [];
function showChat() {
  const open = !$("chat-form").hidden,
    now = Date.now();
  const list = $("chat-lines");
  list.replaceChildren(
    ...chatLines
      .filter((line) => open || now - line.shown < 10000)
      .slice(open ? -30 : -6)
      .map((line) => {
        const item = document.createElement("li");
        if (line.name) {
          const name = document.createElement("strong");
          name.textContent = `${line.name} (J${line.player})`;
          item.append(name, " ");
        } else item.className = "note";
        item.append(line.text);
        return item;
      }),
  );
  list.scrollTop = list.scrollHeight;
}
function addChat(line) {
  chatLines.push({ ...line, shown: Date.now() });
  if (chatLines.length > 50) chatLines.shift();
  showChat();
  setTimeout(showChat, 10100);
}
function openChat() {
  if ($("stage").hidden) return;
  clearInput();
  $("chat-form").hidden = false;
  $("chat").classList.add("open");
  showChat();
  $("chat-input").focus();
}
function closeChat() {
  $("chat-form").hidden = true;
  $("chat").classList.remove("open");
  $("chat-input").blur();
  showChat();
}
$("chat-open").addEventListener("click", () =>
  $("chat-form").hidden ? openChat() : closeChat(),
);
$("chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("chat-input").value.trim();
  if (text) send({ type: "chat", text });
  $("chat-input").value = "";
  closeChat();
});
$("chat-input").addEventListener("keydown", (event) => {
  if (event.code === "Escape") {
    event.preventDefault();
    closeChat();
  }
});
document.addEventListener("keydown", (event) => {
  // Typing a message never moves the player.
  if (event.target === $("chat-input")) return;
  if (
    !kioskRoom &&
    !$("stage").hidden &&
    event.code === "KeyT" &&
    !event.repeat
  ) {
    event.preventDefault();
    openChat();
    return;
  }
  const digit = /^Digit([1-6])$/.exec(event.code);
  if (
    !kioskRoom &&
    !$("stage").hidden &&
    digit &&
    !event.repeat &&
    !event.ctrlKey &&
    !event.altKey &&
    !event.metaKey
  ) {
    event.preventDefault();
    react(reactionIds[Number(digit[1]) - 1]);
    return;
  }
  if ($("stage").hidden || !(event.code in keys)) return;
  event.preventDefault();
  closeTurnIntro();
  held.set(event.code, keys[event.code]);
  input();
});
document.addEventListener("keyup", (event) => {
  if (event.target === $("chat-input") || !(event.code in keys)) return;
  held.delete(event.code);
  input();
});
for (const button of document.querySelectorAll("[data-bit]")) {
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    held.set(event.pointerId, Number(button.dataset.bit));
    button.classList.add("pressed");
    closeTurnIntro();
    input();
  });
  const release = (event) => {
    held.delete(event.pointerId);
    button.classList.remove("pressed");
    input();
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}
window.addEventListener("blur", clearInput);
document.addEventListener("visibilitychange", clearInput);
window.addEventListener("pagehide", () => {
  clearInterval(heartbeat);
  clearInput();
  clearInterval(inputTimer);
  socket?.close();
  pc?.close();
});
if (
  (friendInvite || (visit?.resume && visit.name)) &&
  room &&
  window.isSecureContext &&
  window.RTCPeerConnection
)
  $("join-form").requestSubmit();
