import type { ReactNode } from "react";
import { LYNX } from "../../components/Brand";

/** Only the head: the eyes are drawn apart, so they can act. */
export const HEAD = LYNX.split(/(?<=Z) /)[0];
const EYES = [
  [307.5, 460],
  [628.5, 423],
] as const;

export const COATS = [
  "classic",
  "wild",
  "calico",
  "siamese",
  "caramel",
  "fox",
  "snow",
  "panda",
  "night",
  "aurora",
  "galaxy",
  "robot",
] as const;
export type Coat = (typeof COATS)[number];
export const OUTFITS = [
  "none",
  "wizard",
  "pirate",
  "ninja",
  "astronaut",
  "crown",
  "cowboy",
  "cangaceiro",
  "viking",
  "knight",
  "chef",
  "detective",
  "cap",
  "shades",
  "diver",
  "frog",
  "flowers",
  "devil",
] as const;
export type Outfit = (typeof OUTFITS)[number];
export const ACTS = [
  "game",
  "guitar",
  "drum",
  "headphones",
  "fishing",
  "coffee",
] as const;
export type Act = (typeof ACTS)[number];

const inHead = { clipPath: "url(#lynx-head)" };

/** Fur: what is painted on the head, under the eyes. */
function Fur({ coat }: { coat: Coat }) {
  if (coat === "wild")
    return (
      <g style={inHead}>
        <ellipse cx="450" cy="790" rx="330" ry="190" fill="#f6e3ca" />
        <path
          d="M30 20 130 60 90 190 20 150ZM770-10 650 60 700 170 800 150Z"
          fill="#3b2a24"
        />
        <path
          d="M404 165 400 270M320 185 335 265M492 172 470 258M0 520 120 535M10 610 128 590M860 440 745 475M850 545 750 540"
          stroke="#8a4a26"
          strokeWidth="36"
          strokeLinecap="round"
        />
      </g>
    );
  if (coat === "calico")
    return (
      <g style={inHead}>
        <path
          d="M-20-20H330Q400 210 250 330 130 420 180 560 90 640-20 560Z"
          fill="#e08a45"
        />
        <path
          d="M900-40H590Q520 150 650 260 790 300 760 420L900 470Z"
          fill="#33302f"
        />
        <ellipse cx="640" cy="745" rx="120" ry="80" fill="#e08a45" />
      </g>
    );
  if (coat === "caramel")
    return (
      <g style={inHead}>
        <path
          d="M-20-40H190L250 190Q110 210 50 320L-20 330ZM900-60H670L570 165Q720 180 800 300L900 310Z"
          fill="#9c5f2c"
        />
        <path
          d="M380 130H490Q480 330 560 560 760 600 740 800H150Q160 620 390 580 330 330 380 130Z"
          fill="#f0d0a0"
        />
      </g>
    );
  if (coat === "fox")
    return (
      <g style={inHead}>
        <path
          d="M30 10 120 55 80 190 10 160ZM770-20 660 50 710 170 820 140Z"
          fill="#33211d"
        />
        <path
          d="M-20 500Q150 520 230 620 380 720 480 600 560 700 700 580 780 480 880 450V820H-20Z"
          fill="#fff4e6"
        />
      </g>
    );
  if (coat === "snow")
    return (
      <g style={inHead}>
        <path
          d="M30 10 125 60 90 180 10 150ZM770-20 650 55 700 165 820 140Z"
          fill="#4d5868"
        />
        <g fill="none" stroke="#8b97a8" strokeWidth="26" strokeLinecap="round">
          <path d="M300 250a34 34 0 1 1 30 20M420 215a34 34 0 1 1 30 20M540 240a34 34 0 1 1 30 20M90 560a34 34 0 1 1 30 20M180 650a30 30 0 1 1 28 18M770 510a34 34 0 1 1 30 20M700 620a30 30 0 1 1 28 18M130 400a30 30 0 1 1 28 18" />
        </g>
      </g>
    );
  if (coat === "panda")
    return (
      <g style={inHead}>
        <path
          d="M-20-40H210L300 185Q150 210 70 330L-20 340ZM900-60H650L540 160Q700 180 785 300L900 320Z"
          fill="#22242c"
        />
        <ellipse
          cx="292"
          cy="470"
          rx="125"
          ry="152"
          transform="rotate(18 292 470)"
          fill="#22242c"
        />
        <ellipse
          cx="643"
          cy="434"
          rx="125"
          ry="152"
          transform="rotate(-30 643 434)"
          fill="#22242c"
        />
        <ellipse cx="480" cy="612" rx="44" ry="30" fill="#22242c" />
      </g>
    );
  if (coat === "galaxy")
    return (
      <g style={inHead} fill="#fff">
        <circle cx="120" cy="170" r="15" />
        <circle cx="250" cy="270" r="11" />
        <circle cx="720" cy="130" r="13" />
        <circle cx="470" cy="600" r="13" />
        <circle cx="160" cy="620" r="11" />
        <circle cx="770" cy="560" r="15" />
        <circle cx="330" cy="690" r="10" />
        <path d="m450 215 14 38 38 14-38 14-14 38-14-38-38-14 38-14ZM640 590l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z" />
      </g>
    );
  if (coat === "robot")
    return (
      <g style={inHead}>
        <path
          d="M-20-40H170L250 180 40 330H-20ZM900-60H690L590 160 790 300 900 320Z"
          fill="#ef8a4c"
        />
        <path
          d="M420 150V330M60 640 250 620M800 560 690 590"
          stroke="#6e8793"
          strokeWidth="20"
        />
        <rect
          x="135"
          y="325"
          width="660"
          height="235"
          rx="110"
          transform="rotate(-6.6 465 442)"
          fill="#14222c"
        />
        <path
          d="M385 655 575 633M390 700 580 678"
          stroke="#6e8793"
          strokeWidth="22"
          strokeLinecap="round"
        />
        <circle cx="95" cy="520" r="20" fill="#6e8793" />
        <circle cx="810" cy="440" r="20" fill="#6e8793" />
      </g>
    );
  if (coat === "siamese")
    return (
      <g style={inHead}>
        <path
          d="M-20-40H210L300 200Q150 210 60 330L-20 340ZM900-60H650L540 170Q700 180 790 300L900 320Z"
          fill="#4a3530"
        />
        <ellipse cx="465" cy="530" rx="330" ry="235" fill="#4a3530" />
      </g>
    );
  return null;
}

const Clothes = {
  none: () => null,
  wizard: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M215 160Q330-20 400-215 430-250 540-190 480-170 490-130 530 20 600 160Z"
        fill="#5b4bc4"
      />
      <path
        d="M228 140Q405 190 588 128L600 172Q405 230 212 172Z"
        fill="#e9b27a"
      />
      <path
        d="m402-30 17 36 39 5-29 27 8 39-35-20-35 20 8-39-29-27 39-5Z"
        fill="#ffe08a"
      />
      <ellipse cx="405" cy="180" rx="285" ry="42" fill="#483aa6" />
    </g>
  ),
  pirate: () => (
    <>
      <path
        d="M20 300 640 420 850 330"
        fill="none"
        stroke="#16171d"
        strokeWidth="28"
        style={inHead}
      />
      <path
        d="M520 395Q625 330 735 372 745 530 645 545 540 535 520 395Z"
        fill="#16171d"
      />
      <g className="lynx-hat" transform="rotate(-6.6 405 165)">
        <path
          d="M120 205Q150 90 240 60 320-120 420-120 520-120 580 60 670 90 700 205 410 120 120 205Z"
          fill="#23252f"
        />
        <path
          d="M120 205Q410 120 700 205"
          fill="none"
          stroke="#e9b27a"
          strokeWidth="26"
          strokeLinecap="round"
        />
        <circle cx="410" cy="10" r="48" fill="#f4f1eb" />
        <path d="M382 40H438V78H382Z" fill="#f4f1eb" />
        <circle cx="392" cy="8" r="13" fill="#23252f" />
        <circle cx="430" cy="8" r="13" fill="#23252f" />
      </g>
    </>
  ),
  ninja: () => (
    <>
      <g style={inHead}>
        <path
          d="M-60-80H920V265Q440 300-60 370ZM-60 600Q440 590 920 500V820H-60Z"
          fill="#262b44"
        />
        <path d="M-60 290Q440 225 920 185V262Q440 300-60 368Z" fill="#ef5b6c" />
      </g>
      <g className="lynx-ribbon">
        <path
          d="M800 245 1010 190 975 255ZM800 250 985 320 930 350Z"
          fill="#ef5b6c"
        />
        <circle cx="806" cy="246" r="34" fill="#cf4357" />
      </g>
    </>
  ),
  astronaut: () => (
    <>
      <circle
        cx="430"
        cy="318"
        r="488"
        fill="#bfe3ff"
        fillOpacity=".07"
        stroke="#e6edf5"
        strokeWidth="34"
      />
      <path
        d="M90 130Q160-10 300-75"
        fill="none"
        stroke="#fff"
        strokeWidth="38"
        strokeLinecap="round"
      />
      <rect x="180" y="712" width="500" height="76" rx="38" fill="#8fa3bb" />
      <rect x="350" y="712" width="160" height="76" fill="#ef8a4c" />
    </>
  ),
  crown: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M245 190 215-30 320 62 405-85 490 62 595-30 565 190Z"
        fill="#f2c14e"
        strokeLinejoin="round"
        stroke="#f2c14e"
        strokeWidth="20"
      />
      <path d="M240 148H570V198H240Z" fill="#d99a2b" />
      <circle cx="405" cy="110" r="30" fill="#ef5b6c" />
      <circle cx="312" cy="122" r="19" fill="#25bf9a" />
      <circle cx="498" cy="122" r="19" fill="#25bf9a" />
    </g>
  ),
  cowboy: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M235 190 262-60Q335-130 405-70 475-130 548-60L575 190Z"
        fill="#a8683a"
      />
      <path d="M243 110H567L575 185H235Z" fill="#4a2a19" />
      <path
        d="M40 130Q150 205 405 170 660 205 770 130 720 260 405 245 90 260 40 130Z"
        fill="#8a5128"
      />
      <path
        d="m405 112 9 20 22 3-16 15 4 22-19-10-19 10 4-22-16-15 22-3Z"
        fill="#ffe08a"
      />
    </g>
  ),
  cangaceiro: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M95 215Q70-150 405-170 740-150 715 215 405 95 95 215Z"
        fill="#8a5a34"
      />
      <path
        d="M130 170Q125-105 405-125 685-105 680 170"
        fill="none"
        stroke="#e9b27a"
        strokeWidth="20"
        strokeDasharray="4 44"
        strokeLinecap="round"
      />
      <path
        d="M97 222Q405 100 713 222"
        fill="none"
        stroke="#5e3a1f"
        strokeWidth="40"
      />
      {[
        [405, -25, 1.25],
        [235, 35, 0.9],
        [575, 35, 0.9],
      ].map(([x, y, k]) => (
        <path
          key={x}
          transform={`translate(${x} ${y}) scale(${k})`}
          d="m0-62 17 39 42 4-32 28 10 42-37-22-37 22 10-42-32-28 42-4Z"
          fill="#ffe08a"
        />
      ))}
    </g>
  ),
  viking: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M250 130Q70 130 40-130 150-20 285 10ZM560 130Q740 130 770-130 660-20 525 10Z"
        fill="#f4ead2"
      />
      <path
        d="M52-75Q100-25 150 0L128 60Q75 15 52-75ZM758-75Q710-25 660 0L682 60Q735 15 758-75Z"
        fill="#d9a760"
      />
      <path d="M205 190Q210-55 405-65 600-55 605 190Z" fill="#9fb0c0" />
      <path d="M375-65H435V150H375ZM195 130H615V200H195Z" fill="#d99a2b" />
      <g fill="#8a5b14">
        <circle cx="255" cy="165" r="14" />
        <circle cx="355" cy="165" r="14" />
        <circle cx="455" cy="165" r="14" />
        <circle cx="555" cy="165" r="14" />
      </g>
    </g>
  ),
  knight: () => (
    <>
      <g className="lynx-hat" transform="rotate(-6.6 405 165)">
        <path
          d="M390 120Q350-150 560-215 760-225 790-60 680-130 590-60 500 10 480 130Z"
          fill="#ef5b6c"
        />
      </g>
      <g style={inHead}>
        <path
          d="M-60-80H920V285Q440 320-60 390ZM-60 580Q440 570 920 480V820H-60Z"
          fill="#a9b8c8"
        />
        <path
          d="M-60 335Q440 265 920 230V285Q440 320-60 390ZM-60 580Q440 570 920 480V530Q440 620-60 632Z"
          fill="#7d8ea1"
        />
        <path d="M425-80H495L545 820H455Z" fill="#7d8ea1" />
        <g fill="#3c4858">
          <circle cx="330" cy="680" r="15" />
          <circle cx="385" cy="690" r="15" />
          <circle cx="600" cy="665" r="15" />
          <circle cx="655" cy="650" r="15" />
        </g>
      </g>
    </>
  ),
  chef: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M260 90Q130 70 170-55 215-140 300-115 345-215 425-200 520-195 540-115 650-130 665-25 660 75 555 90Z"
        fill="#fff"
      />
      <path
        d="M330 60Q315 0 335-50M485 60Q500 0 480-50M405 60V-30"
        stroke="#c9ced8"
        strokeWidth="18"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M255 70H560L570 200H245Z" fill="#eef1f5" />
      <path d="M246 178H569L570 202H245Z" fill="#c9ced8" />
    </g>
  ),
  detective: () => (
    <>
      <g className="lynx-hat" transform="rotate(-6.6 405 165)">
        <path d="M195 170Q205-75 405-85 605-75 615 170Z" fill="#a07a4f" />
        <path
          d="M300-50Q270 60 275 170M510-50Q540 60 535 170M225 20Q405-30 585 20M205 100Q405 50 605 100"
          fill="none"
          stroke="#6d4f2f"
          strokeWidth="18"
        />
        <path
          d="M60 235Q120 140 405 140 690 140 750 235 600 190 405 195 210 190 60 235Z"
          fill="#8a6640"
        />
        <path
          d="M405-80Q330-165 290-110 300-60 405-70 510-60 520-110 480-165 405-80Z"
          fill="#6d4f2f"
        />
      </g>
      <g className="lynx-hat">
        <circle
          cx="628"
          cy="423"
          r="122"
          fill="#bfe3ff"
          fillOpacity=".18"
          stroke="#d99a2b"
          strokeWidth="28"
        />
        <path
          d="M735 490Q790 600 750 720"
          fill="none"
          stroke="#d99a2b"
          strokeWidth="12"
        />
      </g>
    </>
  ),
  cap: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path d="M205 190Q210-60 405-70 600-60 605 190Z" fill="#ef5b6c" />
      <path d="M330 190Q325 20 405-70 485 20 480 190Z" fill="#f4f1eb" />
      <path
        d="M350 205Q560 130 800 165 880 180 860 225 600 205 350 235Z"
        fill="#b83b4f"
      />
      <circle cx="405" cy="-70" r="26" fill="#b83b4f" />
    </g>
  ),
  shades: () => (
    <>
      <path
        d="M-10 440 840 345"
        stroke="#14161f"
        strokeWidth="34"
        style={inHead}
      />
      <g className="lynx-shades" transform="rotate(-6.6 468 441)">
        <path
          d="M185 365H440L425 505Q415 560 360 560H265Q210 560 200 505ZM500 365H755L740 505Q730 560 675 560H580Q525 560 515 505Z"
          fill="#14161f"
          stroke="#6b7690"
          strokeWidth="12"
        />
        <path d="M420 365H520V400H420Z" fill="#14161f" />
        <path
          d="M232 400H290L255 480H242ZM547 400H605L570 480H557Z"
          fill="#5d6a8c"
        />
      </g>
    </>
  ),
  diver: () => (
    <>
      <path
        d="M-20 455 880 352"
        stroke="#1d3c52"
        strokeWidth="64"
        style={inHead}
      />
      <path
        d="M700 700Q890 720 890 540V-90"
        fill="none"
        stroke="#f2c14e"
        strokeWidth="52"
        strokeLinecap="round"
      />
      <path
        d="M890 0V-90"
        stroke="#ef5b6c"
        strokeWidth="54"
        strokeLinecap="round"
      />
      <g transform="rotate(-6.6 468 441)">
        <path
          d="M250 320H686Q790 320 790 430T686 560H560Q510 560 468 510 426 560 376 560H250Q146 560 146 430T250 320Z"
          fill="#7fd4ff"
          fillOpacity=".28"
          stroke="#ef8a4c"
          strokeWidth="40"
          strokeLinejoin="round"
        />
        <path
          d="M205 400 250 365M215 455 300 375"
          stroke="#fff"
          strokeWidth="18"
          strokeLinecap="round"
        />
      </g>
    </>
  ),
  frog: () => (
    <>
      <g style={inHead}>
        <path
          d="M-60-80H920V470Q820 260 640 270 440 265 260 300 90 330 30 560L-60 600Z"
          fill="#57b85a"
        />
        <path
          d="M30 560Q90 330 260 300 440 265 640 270 820 260 920 470"
          fill="none"
          stroke="#3b8f45"
          strokeWidth="26"
        />
      </g>
      <g transform="rotate(-6.6 405 165)">
        <circle cx="285" cy="85" r="92" fill="#57b85a" />
        <circle cx="535" cy="85" r="92" fill="#57b85a" />
        <circle cx="285" cy="75" r="58" fill="#fff" />
        <circle cx="535" cy="75" r="58" fill="#fff" />
        <circle cx="298" cy="82" r="30" fill="#1b2a1c" />
        <circle cx="522" cy="82" r="30" fill="#1b2a1c" />
        <path
          d="M345 205Q410 240 475 205"
          fill="none"
          stroke="#3b8f45"
          strokeWidth="20"
          strokeLinecap="round"
        />
      </g>
    </>
  ),
  flowers: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M165 215Q405 90 645 215"
        fill="none"
        stroke="#3b8f45"
        strokeWidth="36"
        strokeLinecap="round"
      />
      {(
        [
          [175, 200, "#ef5b6c", 1],
          [290, 150, "#f4f1eb", 1.15],
          [405, 125, "#f2c14e", 1.35],
          [520, 150, "#b58cf0", 1.15],
          [635, 200, "#ef8a4c", 1],
        ] as const
      ).map(([x, y, fill, k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill={fill}>
          {[0, 72, 144, 216, 288].map((turn) => (
            <circle key={turn} cy="-34" r="28" transform={`rotate(${turn})`} />
          ))}
          <circle r="21" fill={fill === "#f2c14e" ? "#a8683a" : "#ffe08a"} />
        </g>
      ))}
    </g>
  ),
  devil: () => (
    <g className="lynx-hat" transform="rotate(-6.6 405 165)">
      <path
        d="M225 195Q170 20 295-120 285 20 350 175ZM585 195Q640 20 515-120 525 20 460 175Z"
        fill="#e0304a"
      />
      <path
        d="M234 110Q225 60 236 15L292 50Q300 85 312 115ZM576 110Q585 60 574 15L518 50Q510 85 498 115Z"
        fill="#ff7d8c"
      />
    </g>
  ),
} satisfies Record<Outfit, () => ReactNode>;

const Notes = () => (
  <g className="lynx-notes">
    {[0, 1, 2].map((i) => (
      <path
        key={i}
        className="lynx-note"
        style={{ animationDelay: `${-i * 0.8}s` }}
        d="M0 0V-130L95-155V-25M0 0a42 32 0 1 1-1-3ZM95-25a42 32 0 1 1-1-3Z"
      />
    ))}
  </g>
);

/** What it holds, sits on or hears, behind and in front of the head. */
const Props: Record<Act, { back?: ReactNode; front?: ReactNode }> = {
  game: {
    front: (
      <g className="lynx-console">
        <rect x="175" y="570" width="510" height="215" rx="70" fill="#25bf9a" />
        <rect x="310" y="598" width="240" height="160" rx="18" fill="#0e1b26" />
        <g className="lynx-screen">
          <rect x="335" y="700" width="190" height="30" fill="#7dffc4" />
          <rect
            className="lynx-hero"
            x="345"
            y="655"
            width="42"
            height="42"
            fill="#ffe08a"
          />
          <rect
            className="lynx-foe"
            x="480"
            y="655"
            width="42"
            height="42"
            fill="#ef5b6c"
          />
        </g>
        <path d="M243 630V720M198 675H288" stroke="#0e1b26" strokeWidth="38" />
        <circle
          className="lynx-press"
          cx="640"
          cy="645"
          r="28"
          fill="#ef5b6c"
        />
        <circle
          className="lynx-press late"
          cx="595"
          cy="710"
          r="28"
          fill="#ffe08a"
        />
      </g>
    ),
  },
  guitar: {
    front: (
      <>
        <g className="lynx-guitar">
          <path d="M330 690 905 575" stroke="#6b3f26" strokeWidth="56" />
          <path d="M885 535 1000 512 1012 585 900 610Z" fill="#4a2a19" />
          <circle cx="190" cy="690" r="118" fill="#d98a45" />
          <circle cx="345" cy="660" r="90" fill="#d98a45" />
          <circle cx="288" cy="674" r="46" fill="#4a2a19" />
          <path
            className="lynx-strings"
            d="M130 706 950 548M134 726 954 568"
            stroke="#fff3dc"
            strokeWidth="10"
          />
        </g>
        <Notes />
      </>
    ),
  },
  drum: {
    back: (
      <g className="lynx-drum">
        <path d="M140 615H720L690 772H170Z" fill="#ef5b6c" />
        <path
          d="M150 640 250 760 345 640 430 760 520 640 610 760 710 640"
          fill="none"
          stroke="#ffe08a"
          strokeWidth="20"
        />
        <rect x="160" y="745" width="540" height="30" rx="15" fill="#e9b27a" />
        <rect
          className="lynx-skin"
          x="120"
          y="590"
          width="620"
          height="44"
          rx="22"
          fill="#f4f1eb"
        />
      </g>
    ),
    front: <Notes />,
  },
  headphones: {
    back: (
      <path
        d="M40 450C-10 60 200-80 410-85 640-90 870 20 830 410"
        fill="none"
        stroke="#e9b27a"
        strokeWidth="56"
      />
    ),
    front: (
      <>
        <g className="lynx-cups">
          <rect
            x="-50"
            y="380"
            width="110"
            height="215"
            rx="52"
            fill="#ef5b6c"
          />
          <rect
            x="795"
            y="335"
            width="110"
            height="215"
            rx="52"
            fill="#ef5b6c"
          />
        </g>
        <Notes />
      </>
    ),
  },
  fishing: {
    front: (
      <g className="lynx-rod">
        <path
          d="M640 745 1150 395"
          stroke="#a86a3a"
          strokeWidth="32"
          strokeLinecap="round"
        />
        <circle cx="735" cy="700" r="38" fill="#e6edf5" />
        <g className="lynx-line">
          <path d="M1150 395V1130" stroke="#e6edf5" strokeWidth="12" />
          <circle cx="1150" cy="1130" r="42" fill="#f4f1eb" />
          <path d="M1108 1130a42 42 0 0 1 84 0Z" fill="#ef5b6c" />
          <path
            className="lynx-catch"
            d="m1150 1120 34 70 77 10-56 54 14 77-69-37-69 37 14-77-56-54 77-10Z"
            fill="#ffe08a"
          />
        </g>
      </g>
    ),
  },
  coffee: {
    front: (
      <g transform="translate(190 0)">
        <path
          d="M700 605H800Q850 605 850 655T800 705H740"
          fill="none"
          stroke="#e9b27a"
          strokeWidth="36"
        />
        <path
          d="M500 560H745V700Q745 775 670 775H575Q500 775 500 700Z"
          fill="#e9b27a"
        />
        <ellipse cx="622" cy="565" rx="122" ry="26" fill="#4a2a19" />
        {[0, 1].map((i) => (
          <path
            key={i}
            className="lynx-steam"
            style={{ animationDelay: `${-i}s` }}
            d={`M${580 + i * 85} 520q-34-50 0-95t0-95`}
          />
        ))}
      </g>
    ),
  },
};

/** The lynx, drawn from the logo, with its fur, its clothes and its things. */
export function LynxArt({
  coat = "classic",
  outfit = "none",
  act,
}: {
  coat?: Coat;
  outfit?: Outfit;
  act?: Act;
}) {
  const Wear = Clothes[outfit];
  return (
    // The logo's own frame, moved up until the chin rests on the ground.
    <svg
      className={`lynx-art coat-${coat}`}
      viewBox="-10.5 -108 880 880"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="lynx-head">
          <path d={HEAD} />
        </clipPath>
        <linearGradient id="lynx-aurora" x1="0" y1="0" x2="0.5" y2="1">
          <stop stopColor="#7dffc4" />
          <stop offset=".5" stopColor="#25bf9a" />
          <stop offset="1" stopColor="#4a6fe0" />
        </linearGradient>
        <linearGradient id="lynx-galaxy" x1="0" y1="0" x2="0.7" y2="1">
          <stop stopColor="#3a2a8c" />
          <stop offset=".55" stopColor="#8438b8" />
          <stop offset="1" stopColor="#ee5f9a" />
        </linearGradient>
      </defs>
      {act && Props[act].back}
      <g className="lynx-body">
        <path className="companion-head" d={HEAD} />
        <Fur coat={coat} />
        <g className="companion-gaze">
          {EYES.map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y}) rotate(-6.6)`}>
              <circle className="companion-eye" r="80" />
              <path className="companion-lid smile" d="M-64 26Q0-62 64 26" />
              <path className="companion-lid shut" d="M-64-4Q0 46 64-4" />
            </g>
          ))}
        </g>
        <Wear />
        <g className="lynx-nightcap" transform="rotate(-6.6 405 165)">
          <path
            d="M225 175Q270-60 480-95 690-110 800 105 660 15 590 175Z"
            fill="#4a6fe0"
          />
          <path d="M420-85Q330-30 300 170H370Q380-10 500-96Z" fill="#8fa8f5" />
          <rect
            x="200"
            y="135"
            width="415"
            height="72"
            rx="36"
            fill="#f4f1eb"
          />
          <circle cx="800" cy="115" r="52" fill="#f4f1eb" />
        </g>
      </g>
      {act && Props[act].front}
      <g className="lynx-zs">
        {[0, 1].map((i) => (
          <path
            key={i}
            className="lynx-z"
            style={{ animationDelay: `${-i * 1.6}s` }}
            d="M0 0H110L0 120H110"
          />
        ))}
      </g>
    </svg>
  );
}
