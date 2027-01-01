import { useEffect, useRef, useState } from "react";
import {
  Coffee,
  Dices,
  Drum,
  Fish,
  Gamepad2,
  Guitar,
  Headphones,
  Moon,
} from "lucide-react";
import {
  AuroraCanvas,
  type AuroraLook,
  type Rgb,
} from "../../../shared/AuroraCanvas";
import { Modal } from "../../components/Modal";
import { motionEnabled } from "../../utils/motion";
import { t } from "../../i18n";
import {
  COATS,
  LynxArt,
  OUTFITS,
  type Act,
  type Coat,
  type Outfit,
} from "./LynxArt";
import "./Wardrobe.css";

const coatNames = (): Record<Coat, string> => ({
  classic: t("Clássico"),
  wild: t("Selvagem"),
  calico: t("Malhado"),
  siamese: t("Siamês"),
  caramel: t("Caramelo"),
  fox: t("Raposa"),
  snow: t("Neve"),
  panda: t("Panda"),
  night: t("Noturno"),
  aurora: t("Aurora"),
  galaxy: t("Galáxia"),
  robot: t("Robô"),
});
const outfitNames = (): Record<Outfit, string> => ({
  none: t("Sem roupa"),
  wizard: t("Mago"),
  pirate: t("Pirata"),
  ninja: t("Ninja"),
  astronaut: t("Astronauta"),
  crown: t("Rei"),
  cowboy: t("Vaqueiro"),
  cangaceiro: t("Cangaceiro"),
  viking: t("Viking"),
  knight: t("Cavaleiro"),
  chef: t("Chef"),
  detective: t("Detetive"),
  cap: t("Boné"),
  shades: t("Óculos escuros"),
  diver: t("Mergulhador"),
  frog: t("Sapo"),
  flowers: t("Flores"),
  devil: t("Diabinho"),
});
const acts = (): { id: Act | "sleep"; label: string; Icon: typeof Moon }[] => [
  { id: "game", label: t("Jogar"), Icon: Gamepad2 },
  { id: "guitar", label: t("Tocar violão"), Icon: Guitar },
  { id: "drum", label: t("Tocar tambor"), Icon: Drum },
  { id: "headphones", label: t("Ouvir música"), Icon: Headphones },
  { id: "fishing", label: t("Pescar"), Icon: Fish },
  { id: "coffee", label: t("Tomar café"), Icon: Coffee },
  { id: "sleep", label: t("Dormir"), Icon: Moon },
];

/** The sky behind each fur: its night, its light and its brightest edge. */
const SKIES: Record<Coat, [Rgb, Rgb, Rgb]> = {
  classic: [
    [0.024, 0.075, 0.115],
    [0.08, 0.44, 0.48],
    [0.42, 0.95, 0.66],
  ],
  wild: [
    [0.07, 0.05, 0.1],
    [0.34, 0.2, 0.46],
    [0.95, 0.62, 0.42],
  ],
  calico: [
    [0.05, 0.06, 0.13],
    [0.16, 0.3, 0.55],
    [1, 0.7, 0.42],
  ],
  siamese: [
    [0.03, 0.05, 0.12],
    [0.12, 0.3, 0.58],
    [0.5, 0.82, 1],
  ],
  caramel: [
    [0.03, 0.08, 0.1],
    [0.06, 0.4, 0.38],
    [0.98, 0.82, 0.4],
  ],
  fox: [
    [0.02, 0.07, 0.11],
    [0.05, 0.36, 0.46],
    [0.5, 0.95, 0.85],
  ],
  snow: [
    [0.03, 0.06, 0.13],
    [0.18, 0.36, 0.66],
    [0.72, 0.9, 1],
  ],
  panda: [
    [0.02, 0.07, 0.06],
    [0.08, 0.42, 0.24],
    [0.66, 0.95, 0.45],
  ],
  night: [
    [0.03, 0.03, 0.1],
    [0.22, 0.2, 0.6],
    [0.96, 0.78, 0.36],
  ],
  aurora: [
    [0.03, 0.03, 0.12],
    [0.26, 0.16, 0.56],
    [0.86, 0.5, 0.95],
  ],
  galaxy: [
    [0.02, 0.03, 0.1],
    [0.1, 0.22, 0.6],
    [0.45, 0.75, 1],
  ],
  robot: [
    [0.02, 0.05, 0.09],
    [0.06, 0.32, 0.46],
    [0.4, 0.92, 1],
  ],
};
const skyOf = (coat: Coat): AuroraLook => {
  const [night, mid, bright] = SKIES[coat];
  return { night, mid, bright, retro: 0, cell: 0 };
};
const blend = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const pick = <T,>(from: readonly T[], not: T): T => {
  const others = from.filter((x) => x !== not);
  return others[Math.floor(Math.random() * others.length)];
};
const GAZE: Partial<Record<Act | "sleep", [number, number]>> = {
  game: [0, 0.9],
  drum: [0, 0.3],
  fishing: [1, 0.7],
  coffee: [0.6, 0.7],
};

/**
 * The dressing room: the lynx on a hill under its own northern lights, and
 * everything it can wear beside it. Choices apply at once; what it was doing
 * on the hill it goes on doing in the app.
 */
export default function Wardrobe({
  coat,
  outfit,
  onWear,
  onClose,
}: {
  coat: Coat;
  outfit: Outfit;
  onWear: (coat: Coat, outfit: Outfit) => void;
  onClose: (doing?: Act | "sleep") => void;
}) {
  const [tab, setTab] = useState<"coat" | "outfit">("outfit");
  const [worn, setWorn] = useState({ coat, outfit });
  const [doing, setDoing] = useState<Act | "sleep">();
  const stage = useRef<HTMLDivElement>(null);
  const lynx = useRef<HTMLSpanElement>(null);
  const look = useRef(skyOf(coat));
  const shuffle = useRef(0);
  const coats = coatNames();
  const outfits = outfitNames();

  // The sky turns with the fur, from whatever it is showing now.
  useEffect(() => {
    const from = look.current;
    const to = skyOf(worn.coat);
    const start = performance.now();
    let frame = 0;
    const turn = () => {
      const k = Math.min(1, (performance.now() - start) / 600);
      look.current = {
        ...to,
        night: blend(from.night, to.night, k),
        mid: blend(from.mid, to.mid, k),
        bright: blend(from.bright, to.bright, k),
      };
      if (k < 1) frame = requestAnimationFrame(turn);
    };
    turn();
    return () => cancelAnimationFrame(frame);
  }, [worn.coat]);
  useEffect(() => () => clearTimeout(shuffle.current), []);

  const gaze = (x: number, y: number) => {
    stage.current?.style.setProperty("--look-x", x.toFixed(2));
    stage.current?.style.setProperty("--look-y", y.toFixed(2));
  };
  const hop = (high = 26) => {
    if (!motionEnabled()) return;
    lynx.current?.animate(
      [
        { transform: "scale(1.12, 0.82)", easing: "ease-out" },
        {
          transform: `translateY(-${high}px) scale(0.94, 1.08)`,
          easing: "ease-in",
        },
        { transform: "scale(1.1, 0.86)", easing: "ease-out" },
        { transform: "none" },
      ],
      { duration: 460 },
    );
  };
  const wear = (next: { coat: Coat; outfit: Outfit }) => {
    clearTimeout(shuffle.current);
    setWorn(next);
    onWear(next.coat, next.outfit);
    hop();
  };
  /** Clothes fly by, slower and slower, and it keeps the last ones. */
  const surprise = () => {
    clearTimeout(shuffle.current);
    const last = {
      coat: pick(COATS, worn.coat),
      outfit: pick(OUTFITS.slice(1), worn.outfit),
    };
    if (!motionEnabled()) return wear(last);
    const step = (now: typeof worn, left: number) => {
      if (!left) {
        wear(last);
        return hop(54);
      }
      const next = {
        coat: pick(COATS, now.coat),
        outfit: pick(OUTFITS.slice(1), now.outfit),
      };
      setWorn(next);
      shuffle.current = window.setTimeout(
        () => step(next, left - 1),
        60 + (9 - left) * 16,
      );
    };
    step(worn, 9);
  };

  const ids: readonly (Coat | Outfit)[] = tab === "coat" ? COATS : OUTFITS;
  return (
    <Modal
      title={t("Camarim")}
      className="wardrobe-modal"
      onClose={() => onClose(doing)}
    >
      <div
        className="wardrobe"
        onPointerMove={(event) => {
          if (doing || !lynx.current) return;
          const box = lynx.current.getBoundingClientRect();
          const dx = event.clientX - box.left - box.width / 2;
          const dy = event.clientY - box.top - box.height / 2;
          const far = Math.max(110, Math.hypot(dx, dy));
          gaze(dx / far, dy / far);
        }}
      >
        <div
          ref={stage}
          className="wardrobe-stage lynx-live"
          data-mood={doing === "sleep" ? "asleep" : "calm"}
          data-act={doing === "sleep" ? undefined : doing}
        >
          <AuroraCanvas className="wardrobe-sky" focus={0.25} look={look} />
          <svg
            className="wardrobe-hill"
            viewBox="0 0 400 130"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 70Q70 20 150 44T300 30 400 62V130H0Z" />
            <path d="M0 92Q110 34 200 34T400 88V130H0Z" />
          </svg>
          <span className="companion-shape wardrobe-lynx" ref={lynx}>
            <LynxArt
              coat={worn.coat}
              outfit={worn.outfit}
              act={doing === "sleep" ? undefined : doing}
            />
          </span>
          <div className="wardrobe-caption" aria-live="polite">
            <strong>{coats[worn.coat]}</strong>
            <span>
              {worn.outfit === "none" ? t("Ao natural") : outfits[worn.outfit]}
            </span>
          </div>
          <div
            className="wardrobe-acts"
            role="group"
            aria-label={t("Pedir para ele")}
          >
            {acts().map(({ id, label, Icon }) => (
              <button
                key={id}
                aria-label={label}
                aria-pressed={doing === id}
                title={label}
                onClick={() => {
                  const next = doing === id ? undefined : id;
                  setDoing(next);
                  gaze(...(GAZE[next ?? "sleep"] ?? [0, 0]));
                  hop(14);
                }}
              >
                <Icon size={19} />
              </button>
            ))}
          </div>
        </div>
        <div className="wardrobe-closet">
          <div className="wardrobe-bar">
            <div role="tablist" aria-label={t("Camarim")}>
              {(
                [
                  ["outfit", t("Roupas"), OUTFITS.length - 1],
                  ["coat", t("Pelos"), COATS.length],
                ] as const
              ).map(([id, label, count]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                >
                  {label} <small>{count}</small>
                </button>
              ))}
            </div>
            <button className="wardrobe-surprise" onClick={surprise}>
              <Dices size={18} /> {t("Surpresa")}
            </button>
          </div>
          <div className="wardrobe-shelves" role="tabpanel" key={tab}>
            {ids.map((id) => {
              const own =
                tab === "coat"
                  ? { coat: id as Coat }
                  : { outfit: id as Outfit };
              const label =
                tab === "coat" ? coats[id as Coat] : outfits[id as Outfit];
              return (
                <button
                  key={id}
                  aria-pressed={
                    id === (tab === "coat" ? worn.coat : worn.outfit)
                  }
                  onClick={() => wear({ ...worn, ...own })}
                >
                  <LynxArt {...worn} {...own} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
