import type { ReactNode } from "react";
import type { MascotMood } from "./ToTMascot";

import s from "./Warriors.module.css";

const roninColors = { light: "#acffdd", mid: "#33c6a3", dark: "#11515c", trim: "#ffc04b" };

export const heroes = [
  { Portrait: Pawn, name: "The Eternal Pawn", home: "Hearthwood", weapon: "Longsword", story: "Carved by a shepherd, this pawn crossed five kingdoms to earn a golden coat.", light: "#ffdf71", dark: "#b75913", trim: "#ff605c", eyes: "#742614" },
  { Portrait: Fox, name: "Ember Fox", home: "Cinderwood", weapon: "Fire chakram", story: "A forest courier who learned to catch a spinning blade on the run.", light: "#ff9b39", dark: "#ce351d", trim: "#4ce1c5", eyes: "#058782" },
  { Portrait: Owl, name: "Frostwing", home: "The Polar Isles", weapon: null, story: "A snowy owl who guards the sea passage through the winter ice.", light: "#f2feff", dark: "#6097dc", trim: "#6ce8ff", eyes: "#4b5bb3" },
  { Portrait: Rook, name: "Iron Rook", home: "Clockwork Foundry", weapon: null, story: "A walking watchtower built to hold the gates of a city of inventors.", light: "#96abc6", dark: "#344464", trim: "#ff4b38", eyes: "#ffb53c" },
  { Portrait: Ronin, name: "Jade Ronin", home: "Reed Isles", weapon: null, story: "A masterless duelist who learned forks from a river splitting in two.", ...roninColors, eyes: "#90ffca" },
  { Portrait: Serpent, name: "War Fan", home: "Bamboo Strait", weapon: "War fan", story: "A wandering serpent who can turn an arrow aside with one flick of a fan.", light: "#68eab1", dark: "#08776c", trim: "#ff6580", eyes: "#bf5a12" },
] as const;

export type Hero = typeof heroes[number];
export type ArmedHero = Exclude<Hero, { weapon: null }>;
export type Weapon = ArmedHero["weapon"];
type Art = { paint: string; face: ReactNode; mood: MascotMood };

function Ronin({ paint, face }: Art) {
  const { light, mid } = roninColors;
  const ink = "#18182f", trim = "#ffd461";
  const dark = `var(--bronze, ${roninColors.dark})`, accent = `var(--gilt, ${roninColors.trim})`;
  return <>
    <g transform="translate(152 121) rotate(34)">
      <rect x="-8" y="-61" width="16" height="60" rx="4" fill="#27233f"/>
      <path d="M-6 -53 6 -43 -6 -33 6 -23 -6 -13M6 -53 -6 -43 6 -33 -6 -23 6 -13" stroke="#f27850" strokeWidth="2.6"/>
      <rect x="-9" y="-65" width="18" height="9" rx="3" fill="#ffd461"/>
      <rect x="-9" y="-6" width="18" height="38" fill="#124b55"/>
      <rect x="-19" y="-11" width="38" height="9" rx="4" fill="#ffd461"/>
    </g>
    <g fill={paint}>
      <g className={s.ribbon} fill="#ed5148">
        <path d="M103 133Q65 106 9 135L32 136 15 153Q48 133 64 146L38 170 87 155Z"/>
        <path d="M85 136Q67 125 39 134M70 147 58 157" stroke="#ff9c73" fill="none"/>
      </g>
      <path fill={ink} d="M74 169H140L160 200H115L106 178 96 201H51Z"/>
      <path d="M83 123H133L128 158H83Z"/>
      <g className={s.robe}>
        <path d="M83 155H128L161 184 114 192 102 169 87 190 51 181Z"/>
        <path d="M63 174L86 179M128 181L146 177" stroke={light}/>
      </g>
      <path fill={dark} d="M84 126L112 157 138 125 124 123 112 141 98 123Z"/>
      <path d="M73 155H139V165H73Z" fill={trim}/>
      {[-1, 1].map(side => <g key={side} transform={`translate(106 0) scale(${side} 1) translate(-106 0)`}>
        <g className={s.roninArm}>
          <path d="M80 128Q51 126 39 167L73 179 91 140Z" fill={dark}/>
          <path d="M47 153L75 165" stroke={accent} strokeWidth="5"/>
          <g className={s.roninHand}>
            <rect x="66" y="143" width="26" height="23" rx="10"/>
            <path d="M82 150H91M83 157H91" stroke={dark} strokeWidth="2.4"/>
          </g>
        </g>
      </g>)}
    </g>
    <g className={s.head}>
      <g transform="translate(106 101)">
        <g fill={paint}>
          <path d="M-39-20L-49 25 0 38 49 25 39-20Z" fill={dark}/>
          <path fill={ink} d="M-36-16H36L30 17 0 26-30 17Z"/>
          <path fill={trim} d="M-66-10Q-44-30-4-55H6L66-10Q0-15-66-10"/>
          <path d="M-4-47L-37-19M0-44L-14-19M6-46L30-19M15-42L46-17" fill="none" stroke="#ad6327" strokeWidth="2"/>
          <path d="M-65-10Q0-21 65-10L56-4Q0-12-56-4Z" fill={`var(--ivory, ${mid})`}/>
          <path d="M-12-20L0-34 12-20 0-9Z" fill={dark}/><circle cy="-21" r="4" fill={accent}/>
          <path d="M42-6V12L36 26H49L45 12V-6" fill="#ed6251"/>
        </g>
        <g transform="scale(.81 .72) translate(-100 -99)">{face}</g>
        <g className={s.bowedHat}>
          <path d="M-69 6Q-52 -30 0 -55Q52 -30 69 6Q0 44 -69 6Z" fill="#ffc64b"/>
          <path d="M0 -53 -52 4M0 -53 -28 10M0 -53V13M0 -53 28 10M0 -53 52 4" stroke="#be6629" strokeWidth="2"/>
          <path fill={paint} d="M-69 6Q0 32 69 6L58 17Q0 42 -58 17Z"/>
          <path fill="#16494a" d="M-14 8 0 -10 14 8 0 21Z"/>
          <circle cy="7" r="5" fill="#ffd862"/>
        </g>
      </g>
    </g>
  </>;
}

function Pawn({ paint, face }: Art) {
  const ruby = "var(--gilt, #cc2449)";
  const velvet = "var(--bronze, #811537)";
  return <>
    {/* The mantle frames the narrow waist of the pawn. */}
    <path fill={velvet} d="M47 107Q94 128 147 108Q144 153 174 193Q93 219 6 192Q25 157 47 107Z"/>
    <path fill={ruby} d="M62 114Q23 101 21 144L9 135Q2 161 14 175L2 188Q26 206 54 201L85 129Z"/>
    <path d="M10 185Q33 198 50 194M144 173 160 190" fill="none" stroke="#ffce54" strokeWidth="4"/>
    <path fill={paint} d="M112 131Q143 120 155 145L128 167 111 161Z"/>
    <path fill={paint} d="M75 129Q84 159 54 183H146Q116 159 125 129Z"/>
    <path d="M80 151 89 174 100 180 111 174 120 151" fill="none" stroke="var(--bronze, #a65b20)" strokeWidth="3"/>
    <path fill={paint} d="M55 178Q100 182 145 178L152 189V194L161 201V208Q100 216 39 208V201L48 194V189Z"/>
    <path fill={velvet} d="M48 189Q100 194 152 189V195Q100 201 48 195Z" strokeWidth="2.6"/>
    <path d="M73 184H108M54 203 82 205" stroke="white" strokeWidth="4"/>
    <path fill={ruby} d="M53 115 97 129 148 114 135 144 100 160 65 144Z"/>
    <path d="M68 139 100 152 132 139" stroke="#ffde76" fill="none" strokeWidth="4"/>
    <path fill={paint} d="M100 137 115 150 100 171 85 150Z"/>
    <path fill={ruby} d="M100 143 108 151 100 161 92 151Z" stroke="none"/>
    <g className={s.head}>
      <g className={s.plume}>
        <path fill={ruby} d="M113 49C108 1 56 -3 29 33L34 33Q14 49 20 83L40 65 39 74C50 50 73 32 94 52Z"/>
        <path d="M27 65Q56 17 91 31Q64 35 42 60L42 52Z" fill={velvet} stroke="none"/>
        <path d="M45 29Q71 6 95 29" stroke="var(--ivory, #ff8a70)" strokeWidth="5" fill="none"/>
      </g>
      <path fill={paint} d="M86 48 90 33 100 26 110 33 114 48Z"/>
      <circle cx="100" cy="89" r="52" fill={paint}/>
      <path fill="#251e35" d="M54 82Q75 73 100 87Q125 73 146 82C147 116 129 135 100 135S53 116 54 82Z"/>
      {[-1,1].map(side => <g key={side} transform={`translate(100 0) scale(${side} 1)`}>
        <path fill={paint} d="M36 72Q55 68 75 43Q77 64 68 74L76 69Q75 82 62 93L65 99 44 126 37 109 44 89Z"/>
        <path fill="none" stroke="var(--bronze, #995319)" strokeWidth="3" d="M49 81Q63 71 68 60M49 92 64 80M49 100 47 111"/>
        <path fill="none" d="M11 49Q29 54 35 68" stroke="#fffce0" strokeWidth="5"/>
        <path fill={paint} d="M0 74Q26 64 52 77L45 88Q20 79 0 91Z"/>
      </g>)}
      <path d="M100 40 117 65 100 89 83 65Z" fill={paint}/>
      <path d="M100 49 111 65 100 80 89 65Z" fill={ruby} strokeWidth="2.5"/>
      <path d="M100 55 95 64 100 66Z" fill="white" stroke="none"/>
      {face}
    </g>
    <g className={s.offhand}>
      <path fill={paint} d="M17 135 49 121 82 135Q86 176 49 198Q12 176 17 135Z"/>
      <path fill={velvet} d="M24 140 49 129 75 140Q75 171 49 188Q23 171 24 140Z"/>
      <path fill={ruby} d="M28 143 49 134V183Q29 168 28 143Z" stroke="none"/>
      <path fill="#fff1b1" stroke="none" d="M45 154a8 8 0 1 1 8 0Q53 160 60 165H38Q45 160 45 154Z"/>
      <path d="M38 170H60" stroke="#ffde62" strokeWidth="4"/>
      <path d="M21 136 46 125" stroke="#fffbe4" strokeWidth="3"/>
    </g>
  </>;
}

// Mirror the left arm at the chest. Keep both wrists attached as the arms cross.
type PawPose = [elbowX: number, elbowY: number, wristX: number, wristY: number];
const pawPoses: Partial<Record<MascotMood, PawPose>> = {
  thinking: [30, 136, 46, 96],
  great: [32, 111, 13, 68],
  alert: [22, 106, 57, 52],
  checkmate: [65, 178, 128, 135],
};

function FoxPaws({ mood, paint }: Pick<Art, "mood" | "paint">) {
  const pose = pawPoses[mood];
  const [ex, ey, wx, wy] = pose ?? [50, 165, 45, 141];
  const angle = Math.atan2(wx - ex, ey - wy);
  const sleeve = `M76 146L${ex} ${ey}L${wx} ${wy}`;
  return <g className={s.foxPaws} opacity={pose ? 1 : 0}>
    {[-1, 1].map(side => (
      <g key={side} transform={`translate(100 0) scale(${side} 1) translate(-100 0)`}>
        <path className={s.foxSleeve} d={sleeve} strokeWidth="24" fill="none"/>
        <path className={s.foxSleeve} d={sleeve} stroke="#423553" strokeWidth="17" fill="none"/>
        <g className={s.paw} style={{ transform: `translate(${wx}px,${wy}px) rotate(${angle}rad)` }}>
          <rect x="-12" y="-2" width="24" height="10" rx="3" fill="#32d9b7"/>
          <path d="M-10 13H10" stroke="#5debcc" strokeWidth="3"/>
          <g className={s.expression} opacity={mood === "great" ? 1 : 0}>
            <path fill={paint} d="M-9 0Q-17 -4 -17 -16Q-17 -24 -11 -23Q-8 -31 0 -26Q7 -30 11 -22Q18 -21 16 -12Q16 -4 9 0Z"/>
            <path d="M-10 -22V-16M0 -25V-17M10 -21V-15" stroke="#9f351e" strokeWidth="2.6"/>
            <path d="M14 -14H5Q-2 -12 2 -6L10 -5" stroke="#a73d21" fill="#ffd289" strokeWidth="2.5"/>
          </g>
          <g className={s.expression} opacity={mood === "great" ? 0 : 1}>
            <path fill={paint} d="M-9 0Q-15 -7 -12 -18Q-11 -25 -5 -23Q-1 -30 5 -24Q13 -24 11 -11Q18 -14 17 -7L10 0Z"/>
            <path d="M-5 -22 -6 -14M5 -23 4 -15M11 -11 8 -7" stroke="#973921" strokeWidth="2.4"/>
          </g>
        </g>
      </g>
    ))}
  </g>;
}

function Fox({ paint, face, mood }: Art) {
  return <>
    <g className={s.tail}>
      <path fill={paint} d="M94 174C45 132 8 168 17 75C-4 100 6 131 9 136L1 128Q1 215 99 193Z"/>
      <path fill="var(--ivory, #fff0cc)" d="M17 75Q0 96 9 136L1 128 6 160 17 143 29 153 26 134 42 139Q10 127 17 75Z"/>
      <path d="M19 168Q30 187 60 185" stroke="var(--gilt, #ffae44)" fill="none" strokeWidth="5"/>
    </g>
    <path fill="var(--bronze, #332942)" d="M87 158 51 188 35 192Q23 199 37 205H65L101 184 124 189 120 202H156Q155 194 144 189L147 172 117 151Z"/>
    <path d="M48 193 60 199M55 187 68 194M127 192H143" stroke="var(--ivory, #35c1ac)"/>
    <path fill="var(--gilt, #3c3858)" d="M88 122 125 126 137 167 92 174 67 164Z"/>
    <path d="M88 134 119 163M123 131 78 163" stroke="#fff0ca" strokeWidth="7"/>
    <path fill="var(--gilt, #19968c)" d="M76 154 132 160 135 170 72 164Z"/>
    <path fill="var(--ivory, #30cdb7)" d="M116 130Q68 106 36 131L44 135 20 144Q42 160 80 134L93 151 141 133Z"/>
    <g className={s.offhand}>
      <path fill="var(--bronze, #472e40)" d="M80 140Q55 149 44 166C24 182 55 193 67 173L89 157Z"/>
      <path d="M48 160 63 174M54 154 69 168" stroke="var(--ivory, #35c1ac)"/>
      <path fill={paint} d="M48 162Q32 160 33 174Q40 187 54 179L58 172Z"/>
      <path d="M37 169 42 174M44 166 48 170" stroke="var(--bronze, #bf371c)" strokeWidth="2.5"/>
    </g>
    <g className={s.head}>
      <g className={s.hackles} fill={paint}>
        <path d="M70 66 67 42 85 53 86 34 100 49 115 30 114 49 135 40 127 66Z"/>
        <path d="M57 80 29 66 33 85 16 80 29 98 14 102 46 112ZM143 80 171 66 167 85 184 80 171 98 186 102 154 112Z"/>
      </g>
      <path fill={paint} d="M52 83Q33 50 43 22Q67 31 83 59Q103 51 119 58Q131 35 156 22Q167 52 149 84L164 91 151 96 165 104 133 121 101 139 70 124 35 105 49 97 36 90Z"/>
      <path fill="var(--bronze, #502839)" d="M54 66 49 36 72 61ZM129 60 151 36 146 67Z"/>
      <path fill="var(--ivory, #ffb683)" stroke="none" d="M54 51 54 43 62 53Z M142 52 148 43 146 54Z"/>
      <path fill="var(--ivory, #ffefce)" stroke="none" d="M44 104 63 104 53 95Q78 99 100 112Q131 96 148 95L138 104H155L101 136Z"/>
      <path d="M72 69 84 76M129 69 117 76" stroke="#fff2bd" strokeWidth="5"/>
      <path d="M94 109Q100 106 106 109L100 114Z" fill="#241b32"/>
      {face}
    </g>
    <FoxPaws paint={paint} mood={mood}/>
  </>;
}

function Owl({ paint, face }: Art) {
  return <>
    <path fill="var(--bronze, #486eb1)" d="M74 156 67 209 88 196 98 216 111 197 130 209 123 152Z"/>
    {[-1, 1].map(side => (
      <g key={side} transform={`translate(100 0) scale(${side} 1) translate(-100 0)`}>
        <g className={s.owlWing}>
          <g className={s.feathers}>
            <path fill={paint} d="M69 125C39 127 9 96 -5 61Q-13 88 6 111L-5 103Q-3 130 23 145L9 141Q20 163 63 168Z"/>
            <path fill="var(--ivory, #eafaff)" stroke="none" d="M47 126Q22 117 1 80Q14 119 37 129L26 128Q40 142 59 144Z"/>
            <path d="M6 111Q18 126 36 133M23 145 43 151" stroke="var(--bronze, #4980c7)" fill="none"/>
          </g>
        </g>
      </g>
    ))}
    <path fill={paint} d="M56 111Q44 168 80 186Q100 200 124 185Q149 164 139 111Z"/>
    <path fill="#f8ffff" stroke="none" d="M99 133Q64 140 80 180Q100 194 121 179Q135 139 99 133Z"/>
    <path d="M86 151l5 4 5-4M105 151l5 4 5-4M96 164l5 4 5-4" stroke="var(--gilt, #8eb6e2)" fill="none"/>
    <path d="M68 185Q77 174 87 187L83 198 78 190 72 196ZM114 187Q124 174 134 185L129 196 124 190 118 198Z" fill="var(--gilt, #ffb944)"/>
    <path d="M59 123Q99 143 141 123L135 137 101 148 64 137Z" fill="var(--gilt, #6560ae)"/>
    <path d="M100 130 112 142 100 154 88 142Z" fill="var(--ivory, #60eaff)"/>
    {[-1, 1].map(side => (
      <g key={side} transform={`translate(100 0) scale(${side} 1) translate(-100 0)`}>
        <g className={s.folded}>
          <path fill={paint} d="M67 122Q38 138 62 181L67 174 76 181 78 173 91 179Q104 142 67 122Z"/>
          <path d="M60 148Q63 161 67 165M72 150 77 165M83 154 89 168" stroke="#527dbd" fill="none"/>
        </g>
        <g className={s.thumb}>
          <path d="M44 150Q27 154 18 141L16 123Q17 114 29 114L27 102Q27 91 35 96Q44 99 47 116L55 121V144Z" fill={paint}/>
          <path d="M19 124H31M19 133H31M23 142H33M43 121V141" stroke="#527dbd"/>
        </g>
      </g>
    ))}
    <g className={s.head}>
      <path fill={paint} d="M52 77 30 48Q60 46 76 58Q98 46 124 58Q142 46 170 48L148 77C165 115 134 137 100 137S35 114 52 77Z"/>
      <path fill="#fff" stroke="var(--bronze, #5085bf)" d="M100 89C50 47 38 105 71 119L100 134 129 119C162 105 150 47 100 89Z"/>
      <path fill="var(--bronze, #4974bf)" d="M43 62 81 73 100 89 120 72 156 62 128 83 100 94 69 82Z"/>
      <g className={s.beak} strokeWidth="2.5">
        <path fill="#e58421" d="M90 111Q92 122 100 125Q108 122 110 111Z"/>
        <path fill="#ffbd40" d="M89 111Q100 99 111 111L100 120Z"/>
        <path d="M94 111 99 108" stroke="#fff4a4" fill="none"/>
      </g>
      {face}
      <g className={s.monocle}>
        <path d="M136 104Q158 137 129 152" fill="none" stroke="#9c611a" strokeDasharray="3 4"/>
        <circle cx="120" cy="99" r="18" fill="#68dcff44" stroke="#432845" strokeWidth="7"/>
        <circle cx="120" cy="99" r="18" fill="none" stroke="#ffd85c" strokeWidth="4"/>
        <path d="M109 97Q111 90 119 88M127 108 131 104" fill="none" stroke="white"/>
      </g>
    </g>
  </>;
}

function Hammer() {
  return <>
    <rect x="-6" y="-73" width="12" height="95" rx="4" fill="#c67843"/>
    <path d="M-7 -34H7M-7 -24H7"/>
    <path fill="#50617f" d="M-32 -85H28L37 -77V-51L28 -43H-32L-37 -48V-80Z"/>
    <path d="M-24 -85V-43M22 -85V-43" stroke="#bcd4e8" strokeWidth="6"/>
    <path d="M0 -78 14 -64 0 -50 -14 -64Z" fill="#ff812c"/>
    <path d="M0 -70 6 -64 0 -58 -6 -64Z" fill="#ffef9e" stroke="none"/>
  </>;
}

function Rook({ paint, face }: Art) {
  return <>
    {[51,113].map(x => <g key={x} transform={`translate(${x} 165)`}>
      <path fill="#2b2c42" d="M1 0H35V38H1Z"/>
      <path fill={paint} d="M-3 16H38L43 32V43H-10V32Z"/>
      <path d="M-8 34H41M7 23H27"/>
    </g>)}
    <path fill="var(--bronze, #233044)" d="M30 113V72H52V115M126 109V61H143V110"/>
    <path fill={paint} d="M35 114H166V144L139 182H61L35 144Z"/>
    <path fill="var(--bronze, #34435e)" d="M47 120 63 171 93 175 79 121Z M153 120 137 171 107 175 121 121Z"/>
    <circle cx="100" cy="150" r="24" fill="#273146"/>
    <circle className={s.core} cx="100" cy="150" r="16" fill="#ef472e"/>
    <path fill="#fff492" stroke="none" d="M102 137 89 153H99L97 164 110 147H101Z"/>
    {[1,-1].map(side => (
      <g key={side} transform={`translate(100 0) scale(${side} 1) translate(-100 0)`}>
        <g className={s.rookArm} data-side={side}>
          <path fill="#283348" d="M18 128H50V180H18Z"/>
          <rect x="10" y="157" rx="9" width="47" height="38" fill={paint}/>
          <path d="M22 195V181M34 195V181M46 195V181"/>
          <path className={s.core} d="M22 168H45" stroke="#ff5336" strokeWidth="5"/>
        </g>
        <g className={s.flex}>
          <path d="M53 134Q33 158 5 140L-7 101 19 95 24 113Q37 99 55 118Z" fill="#303f5e"/>
          <path d="M7 122Q21 93 44 110L51 131Q25 144 7 122Z" fill={paint}/>
          <path d="M-9 95 18 87 25 118 11 130 -4 120Z" fill={paint}/>
          <rect x="-10" y="64" width="39" height="36" rx="8" fill={paint}/>
          <path d="M0 65V76M10 65V76M20 65V76M28 83H14L10 92"/>
          <path d="M-2 108 18 104" stroke="#ff5036" strokeWidth="5"/>
        </g>
        <path fill={paint} d="M11 150 16 121 39 109H64L55 150Z"/>
        <path className={s.core} d="M28 124 23 141M42 124 37 141" stroke="#ff5336" strokeWidth="6"/>
      </g>
    ))}
    <g className={s.head}>
      <path fill={paint} d="M45 49H68V64H86V45H114V64H132V49H155V78L147 87V119L134 131H66L53 119V87L45 78Z"/>
      <path d="M52 55H62M94 51H108M138 55H148" stroke="#effbff" strokeWidth="4"/>
      <rect x="58" y="82" width="84" height="32" rx="8" fill="#171d2e"/>
      <rect x="76" y="113" width="48" height="16" rx="5" fill="#25293b"/>
      {face}
    </g>
    <g className={s.smash}>
      <ellipse cx="108" cy="220" rx="53" ry="6" stroke="none" fill="#181825" opacity=".3"/>
      <g className={s.target}>
        <path fill="#ffbc34" d="M74 219 62 175 91 191 106 166 123 191 152 173 141 219Z"/>
        <path d="M76 210H139M80 200H134" stroke="#ffed76" strokeWidth="5"/>
        <path fill="#ed3346" d="M98 194 106 183 114 194 106 206Z"/>
      </g>
      <g className={s.shards} fill="#ffd247">
        <path d="M55 216 39 200 60 206ZM147 213 159 198 164 211ZM65 194 55 179 69 182Z"/>
        <path d="M33 187 49 196M156 186 169 174M163 193 183 188" stroke="#ffaf2b" strokeWidth="5"/>
      </g>
      <path className={s.strikingArm} d="M164 132 164 157" strokeWidth="23"/>
      <g className={s.hammer}>
        <Hammer/>
        <rect x="-18" y="-17" width="36" height="34" fill={paint} rx="7"/>
        <path d="M-15 -6H3M-15 5H3"/>
      </g>
    </g>
  </>;
}

function OpenFan() {
  return <g className={s.openFan}>
    {Array.from({ length: 12 }, (_, i) =>
      <g key={i} transform={`rotate(${(i - 5.5) * 13})`}>
        <path d="M0 0 -9 -76H9Z" fill={i % 2 ? "#dc2d55" : "#ff607d"} stroke="#952342" strokeWidth="1.5"/>
        <path d="M-8 -70H8L7 -61H-7Z" fill="#ffe3a9" stroke="none"/>
        <path d="M-9 -76 0 0 9 -76" stroke="#ffcc6f" fill="none" strokeWidth="1.5"/>
      </g>
    )}
    <circle r="7" fill="#feaf35"/>
    <g className={s.fanSign}>
      <circle cy="-41" r="22" fill="#29233e" stroke="#ffdf8a"/>
      {[-7,7].map(x => <g key={x} transform={`translate(${x} -42)`} fill="#42ffff" stroke="none">
        <path d="M-4 -13H4L3 4H-3Z"/><circle cy="11" r="3.6"/>
      </g>)}
    </g>
  </g>;
}

function Serpent({ paint, face }: Art) {
  return <>
    <g className={s.fanArms}>
      {[1,-1].map(side => <g key={side} transform={`translate(100 0) scale(${side} 1) translate(-100 0)`}>
        <path d="M76 158Q-7 112 46 60" fill="none" strokeWidth="20"/>
        <path d="M76 158Q-7 112 46 60" fill="none" stroke="#099378" strokeWidth="13"/>
        <path d="M24 69 39 78M22 77 36 85" stroke="#66e8ad" strokeWidth="5"/>
      </g>)}
    </g>
    <g className={s.snakeBody}>
    <g className={s.rattle}>
      <path d="M68 194C-13 189 0 125 24 118C7 146 40 153 67 150Z" fill={paint}/>
      <g className={s.tailTip}>
        <path d="M22 154C-19 135 18 112 -4 83Q40 93 22 129L30 144Z" fill={paint}/>
        <path d="M6 119 24 124M7 105 25 110" stroke="#ffca55" strokeWidth="6"/>
      </g>
    </g>
    <g className={s.coil}>
      <path d="M114 177Q198 191 176 119Q210 129 197 170Q184 201 122 199Z" fill={paint}/>
      <g className={s.bell}>
        <path d="M174 137Q156 110 182 84Q198 107 193 142Z" fill={paint}/>
        <path d="M178 104 188 103M175 115 191 113M176 127 193 124" stroke="#ffd660" strokeWidth="7"/>
        <path d="M161 95 156 104M201 90 206 101" stroke="#eda137" fill="none" strokeWidth="4"/>
      </g>
    </g>
    <path d="M48 181C-6 158 62 135 129 156C157 162 169 184 138 196Z" fill="var(--bronze, #0d796e)"/>
    <path d="M87 103C56 149 140 155 87 185L142 187C186 151 98 152 135 113Z" fill={paint}/>
    <path d="M87 125Q82 148 118 169" fill="none" stroke="var(--ivory, #ffde9b)" strokeWidth="16"/>
    <path d="M84 141 101 136M93 152 108 146M104 163 117 155" stroke="var(--bronze, #b47854)" strokeWidth="2"/>
    <path d="M61 161Q17 169 18 192C20 216 180 218 172 186C162 153 62 196 61 161Z" fill={paint}/>
    <path d="M26 188Q41 173 51 174M71 191Q89 193 124 186" stroke="var(--ivory, #a3f6c9)" fill="none" strokeWidth="5"/>
    <path fill="var(--gilt, #e24b6a)" d="M94 122Q31 114 11 147L33 141 29 151Q46 152 74 132L94 144 135 123Z"/>
    <g className={s.head}>
      <path fill={paint} d="M47 78Q31 127 78 132L127 130Q154 125 149 76Z"/>
      <path fill="var(--ivory, #ffe7b0)" stroke="none" d="M63 116Q100 99 139 116L129 127 77 130Z"/>
      <path fill="var(--gilt, #c98b45)" d="M13 82 98 28 181 82Q98 101 13 82Z"/>
      <path d="M98 28 56 78M98 28 83 76M98 28 114 76M98 28 142 78" stroke="var(--bronze, #a35438)"/>
      <path fill="var(--ivory, #ffdd8d)" d="M13 82Q101 58 181 82Q99 78 13 90Z"/>
      <path fill="var(--bronze, #334641)" d="M22 88Q87 81 173 82Q123 92 51 92Z"/>
      <path fill="var(--gilt, #ee5573)" d="M81 43 98 28 114 43Z"/>
      <path d="M27 90V113" stroke="#ffc64c"/>
      <path d="M27 106 21 121 35 119Z" fill="var(--gilt, #ee5573)"/>
      {face}
    </g>
    </g>
    <OpenFan/>
    <g className={s.fanHands}>
      {[1,-1].map(side => <g key={side} transform={`translate(100 0) scale(${side} 1) translate(-100 0)`}>
        <rect x="31" y="47" width="25" height="25" rx="9" fill={paint}/>
        <path d="M45 53H54M45 60H54" stroke="#03685f" strokeWidth="2.5"/>
      </g>)}
    </g>
    <g className={s.fanGrip}>
      <path d="M132 157 96 164" strokeWidth="18"/>
      <path d="M132 157 96 164" stroke="#0d796e" strokeWidth="12"/>
      <rect x="84" y="148" width="24" height="22" rx="9" fill={paint}/>
      <path d="M85 155H96M85 162H96" stroke="#086659" strokeWidth="2.5"/>
    </g>
  </>;
}

export function WeaponArt({ weapon }: { weapon: Weapon }) {
  switch (weapon) {
    case "Longsword":
      return <>
        <path fill="#cde9ff" d="M-10 -21 -13 -72 0 -103 13 -72 10 -21Z"/>
        <path fill="#fff" d="M0 -96V-24H-8L-10 -71Z" stroke="none"/>
        <path d="M0 -80V-38" stroke="#688dbd" strokeWidth="3"/>
        <path fill="#ffce52" d="M-5 22V-14Q-24 -11 -27 -34L-10 -25H10L27 -34Q24 -11 5 -14V22Z"/>
        <path fill="#ffe791" d="M0 -35 11 -22 0 -10 -11 -22ZM0 15 8 22 0 30 -8 22Z"/>
        <path fill="#e43050" stroke="none" d="M0 -29 5 -22 0 -16 -5 -22Z"/>
      </>;
    case "Fire chakram":
      return <g>
        <path d="M0 8V-29" stroke="#321a37" strokeWidth="9"/>
        <g className={s.disc}>
          <circle cy="-34" r="25" strokeWidth="12" fill="none"/>
          <circle cy="-34" r="25" stroke="#ff8b21" strokeWidth="7" fill="none"/>
          {[0,90,180,270].map(a => <path key={a} transform={`rotate(${a} 0 -34)`} d="M-18 -51Q3 -83 28 -61Q10 -63 5 -52L-12 -43Z" fill="#ffdf67"/>)}
          <circle cy="-34" r="6" fill="#ff6338"/>
        </g>
      </g>;
    case "War fan":
      return <>
        <path d="M-6 10 -39 -63Q0 -94 39 -63L6 10Z" fill="#ef5470"/>
        <path d="M-34 -53Q0 -79 34 -53L27 -38Q0 -56 -27 -38Z" fill="#ffe6b3"/>
        <path d="M0 2 -19 -72M0 2V-76M0 2 19 -72" strokeWidth="2" stroke="#932848"/>
        <path d="M0 7 -39 -63M0 7 39 -63" stroke="#ffd48a" strokeWidth="4"/>
        <circle cy="-46" r="10" fill="#ffb735" />
      </>;
  }
}
