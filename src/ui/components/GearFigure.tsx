import { useState, type ReactNode } from 'react';
import type { EquipmentPiece, Player } from '../../engine';
import { wikiImage } from '../labels';

/*
 * Onze eigen held, in een blokkige low-poly fantasy-stijl: elk blok heeft een lichte en een donkere
 * kant. Hij "draagt" de gekozen gear: kleuren en vormen komen uit de itemnamen (materiaal, type
 * helm, robe of broek), het wapen en het schild zijn de plaatjes van de wiki.
 * Herkenningstekens van de calculator: de oranje sjaal en de riemgesp in de vorm van een hitsplat.
 * Het is een eigen ontwerp, geen model uit de game.
 */

export type FighterKind = 'ranged' | 'magic' | 'melee';

/** Kleur per materiaal of set; de eerste regel die past, wint. */
const PALETTE: readonly [RegExp, string][] = [
  [/3rd age/i, '#e6e6e6'],
  [/infernal cape/i, '#b8331a'],
  [/fire cape|fire max cape/i, '#e0571b'],
  [/torva/i, '#7a6a52'],
  [/masori/i, '#c9a46e'],
  [/armadyl/i, '#d8d2bd'],
  [/bandos/i, '#6e5f3e'],
  [/ancestral/i, '#2c3366'],
  [/virtus/i, '#3b2c52'],
  [/inquisitor/i, '#c9c9c0'],
  [/justiciar/i, '#d9c79a'],
  [/crystal/i, '#9fdcec'],
  [/void/i, '#3a3a3a'],
  [/black d'hide|black dragonhide/i, '#2b2b2b'],
  [/red d'hide/i, '#8f2a1c'],
  [/blue d'hide/i, '#2f4f9a'],
  [/green d'hide/i, '#3f6b2a'],
  [/hueycoatl/i, '#4c7a3c'],
  [/mixed hide/i, '#7a5a3a'],
  [/karil/i, '#4f4f3c'],
  [/ahrim/i, '#3c3c46'],
  [/dharok|guthan|torag|verac/i, '#6c6c6c'],
  [/mystic/i, '#2f4f9a'],
  [/dragon/i, '#a3241a'],
  [/rune|runite/i, '#3a95a8'],
  [/adamant/i, '#3f6e4b'],
  [/mithril/i, '#41508f'],
  [/obsidian|toktz|tzhaar/i, '#2d2433'],
  [/granite/i, '#7d7d73'],
  [/black/i, '#2e2e2e'],
  [/steel/i, '#9aa0a6'],
  [/iron/i, '#6a6a6a'],
  [/bronze/i, '#8e5c2c'],
  [/saradomin/i, '#e8e6f5'],
  [/zamorak/i, '#8f1f1f'],
  [/guthix/i, '#2f6f2f'],
  [/ava's/i, '#6b4a2a'],
  [/slayer helm|black mask/i, '#1f1f1f'],
  [/leather|coif|snakeskin/i, '#7a5a35'],
  [/barrows gloves|ferocious/i, '#5a3a24'],
  [/pegasian|primordial|eternal/i, '#8a5a2a'],
];

/** Kleur van een amulet (klein accent op de borst). */
const NECK_PALETTE: readonly [RegExp, string][] = [
  [/glory/i, '#2a6fd1'],
  [/fury|rancour/i, '#d4af37'],
  [/torture/i, '#a3241a'],
  [/anguish/i, '#3f9a3f'],
  [/occult/i, '#7a3aa0'],
  [/salve/i, '#9fbfa0'],
  [/power|strength|accuracy/i, '#c03030'],
];

const SKIN = '#e2ad80';
const HAIR = '#5e3d1f';
const SCARF = '#ff8a1f';
const OUTLINE = '#1a120a';

/** Mengt een hex-kleur met zwart (amount < 0) of wit (amount > 0). */
function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const target = amount < 0 ? 0 : 255;
  const mix = (c: number) => Math.round(c + (target - c) * Math.abs(amount));
  const [r = 0, g = 0, b = 0] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Vaste kleur voor onbekende items, afgeleid van de naam (dezelfde naam geeft dezelfde kleur). */
function hashColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  const h = (Math.abs(hash) % 360) / 360;
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    const c = 0.38 - 0.11 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255);
  };
  return `#${((1 << 24) | (f(0) << 16) | (f(8) << 8) | f(4)).toString(16).slice(1)}`;
}

function colorOf(item: EquipmentPiece | null, fallback: string, palette = PALETTE): string {
  if (!item) return fallback;
  return palette.find(([pattern]) => pattern.test(item.name))?.[1] ?? hashColor(item.name);
}

type HelmShape = 'full' | 'med' | 'hood' | 'hat' | 'mask';

function helmShape(item: EquipmentPiece): HelmShape {
  const name = item.name.toLowerCase();
  if (/coif|hood|cowl/.test(name)) return 'hood';
  if (/hat|wizard|crown|headband|bandana/.test(name)) return 'hat';
  if (/mask/.test(name)) return 'mask';
  if (/med helm/.test(name)) return 'med';
  return 'full';
}

const isSkirt = (item: EquipmentPiece | null) =>
  item !== null && /skirt|robe bottom|robeskirt|tassets|chainskirt/i.test(item.name);
const isPlate = (item: EquipmentPiece | null) =>
  item !== null && /platebody|chestplate|torso|cuirass|plate/i.test(item.name);
const isHide = (item: EquipmentPiece | null) =>
  item !== null && /d'hide|hide|leather|body \(g\)|top/i.test(item.name) && !isPlate(item);

/** Low-poly blok: een vlak met een lichte voorkant en een donkere zijkant. */
function Block({ front, side, color }: { front: string; side: string; color: string }) {
  return (
    <g>
      <path
        d={side}
        fill={shade(color, -0.32)}
        stroke={OUTLINE}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d={front} fill={color} stroke={OUTLINE} strokeWidth="1.2" strokeLinejoin="round" />
    </g>
  );
}

/**
 * Plaatje van de wiki in de tekening, met een getekende vorm als het plaatje niet laadt. Een ander
 * item op dezelfde plek (bijv. een ander schild) probeert het weer.
 */
function WikiSprite({
  item,
  x,
  y,
  size,
  rotate,
  fallback,
}: {
  item: EquipmentPiece;
  x: number;
  y: number;
  size: number;
  rotate: number;
  fallback: ReactNode;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  if (!item.image || failedImage === item.image) return <>{fallback}</>;
  return (
    <image
      href={wikiImage(item.image)}
      x={x}
      y={y}
      width={size}
      height={size}
      transform={`rotate(${rotate} ${x + size / 2} ${y + size / 2})`}
      onError={() => setFailedImage(item.image)}
    />
  );
}

function FallbackWeapon({ kind }: { kind: FighterKind }) {
  if (kind === 'ranged') {
    return (
      <g>
        <path d="M86 24 Q99 46 86 68" fill="none" stroke="#7a5528" strokeWidth="3.5" />
        <line x1="86" y1="24" x2="86" y2="68" stroke="#e8e0c8" strokeWidth="1" />
      </g>
    );
  }
  if (kind === 'magic') {
    return (
      <g>
        <line x1="86" y1="12" x2="80" y2="82" stroke="#6b4a24" strokeWidth="3.5" />
        <circle cx="86" cy="11" r="5" fill="#7fd0ff" stroke="#2f4f9a" strokeWidth="1" />
      </g>
    );
  }
  return (
    <g>
      <line
        x1="80"
        y1="44"
        x2="94"
        y2="8"
        stroke="#c9d1d9"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <line x1="74" y1="42" x2="86" y2="49" stroke="#5a3d1e" strokeWidth="3.5" />
    </g>
  );
}

function Helmet({ item }: { item: EquipmentPiece }) {
  const color = colorOf(item, '#777');
  const dark = shade(color, -0.32);
  switch (helmShape(item)) {
    case 'hood':
      return (
        <g>
          <path
            d="M34 34 L33 14 Q48 0 63 14 L62 34 L57 34 L57 18 L39 18 L39 34 Z"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.2"
          />
          <path d="M57 18 L57 34 L62 34 L63 14 Z" fill={dark} />
        </g>
      );
    case 'hat':
      return (
        <g>
          <path d="M32 12 L64 12 L62 17 L34 17 Z" fill={dark} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M38 13 L48 -3 L58 13 Z" fill={color} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M48 -3 L58 13 L53 13 Z" fill={dark} />
        </g>
      );
    case 'mask':
      return (
        <g>
          <path d="M35 8 L61 8 L61 34 L35 34 Z" fill={color} stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M55 8 L61 8 L61 34 L55 34 Z" fill={dark} />
          <rect x="39" y="18" width="5" height="3" fill="#111" />
          <rect x="49" y="18" width="5" height="3" fill="#111" />
        </g>
      );
    case 'med':
      return (
        <g>
          <path
            d="M34 21 L34 12 Q48 2 62 12 L62 21 Z"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.2"
          />
          <path d="M56 8 Q61 10 62 12 L62 21 L56 21 Z" fill={dark} />
          <rect
            x="46.5"
            y="19"
            width="3"
            height="8"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1"
          />
        </g>
      );
    default:
      return (
        <g>
          <path
            d="M34 7 L62 7 L63 35 L33 35 Z"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M56 7 L62 7 L63 35 L57 35 Z" fill={dark} />
          <path d="M37 17 L59 17 L59 21 L37 21 Z" fill="#111" />
          <line x1="48" y1="22" x2="48" y2="32" stroke={OUTLINE} strokeWidth="1" />
          <path d="M44 7 L48 1 L52 7 Z" fill={dark} stroke={OUTLINE} strokeWidth="1" />
        </g>
      );
  }
}

/** Onze held met de uitrusting van de speler. */
export function GearFigure({ player, kind }: { player: Player; kind: FighterKind }) {
  const eq = player.equipment;
  const body = colorOf(eq.body, '#b89a62');
  const legs = colorOf(eq.legs, '#5a4030');
  const feet = colorOf(eq.feet, '#3a2a1a');
  const hands = eq.hands ? colorOf(eq.hands, SKIN) : SKIN;
  const reach = kind === 'melee' ? 'rotate(-35 62 40)' : 'rotate(-8 62 40)';

  return (
    <svg className="fighter" viewBox="0 0 104 140" aria-hidden="true">
      <ellipse cx="48" cy="135" rx="24" ry="4" fill="rgb(0 0 0 / 25%)" />

      {/* Cape en de wapperende punt van de sjaal, achter de rug */}
      {eq.cape && (
        <Block
          color={colorOf(eq.cape, '#6b4a2a')}
          front="M33 37 L63 37 L69 106 Q48 113 27 106 Z"
          side="M58 37 L63 37 L69 106 L62 108 Z"
        />
      )}
      <path
        className="scarf-tail"
        d="M36 38 Q24 44 16 40 L19 47 Q28 50 38 44 Z"
        fill={SCARF}
        stroke={OUTLINE}
        strokeWidth="1"
      />

      {/* Achterste arm met schild */}
      <Block
        color={body}
        front="M24 38 L33 38 L33 56 L25 56 Z"
        side="M24 38 L27 38 L27 56 L25 56 Z"
      />
      <Block
        color={body}
        front="M25 55 L33 55 L32 70 L26 70 Z"
        side="M25 55 L28 55 L28 70 L26 70 Z"
      />
      <path d="M25.5 69 L32.5 69 L32 76 L26 76 Z" fill={hands} stroke={OUTLINE} strokeWidth="1" />
      {eq.shield && (
        <WikiSprite
          item={eq.shield}
          x={6}
          y={42}
          size={28}
          rotate={0}
          fallback={
            <Block
              color={colorOf(eq.shield, '#777')}
              front="M12 44 L32 44 L32 60 Q22 74 12 60 Z"
              side="M26 44 L32 44 L32 60 Q29 66 26 68 Z"
            />
          }
        />
      )}

      {/* Benen of robe, en laarzen met omslag */}
      {isSkirt(eq.legs) ? (
        <Block
          color={legs}
          front="M33 73 L63 73 L67 114 L29 114 Z"
          side="M56 73 L63 73 L67 114 L59 114 Z"
        />
      ) : (
        <>
          <Block
            color={legs}
            front="M35 73 L47 73 L47 113 L35 113 Z"
            side="M43 73 L47 73 L47 113 L43 113 Z"
          />
          <Block
            color={legs}
            front="M49 73 L61 73 L61 113 L49 113 Z"
            side="M57 73 L61 73 L61 113 L57 113 Z"
          />
          <line x1="36" y1="93" x2="46" y2="93" stroke={shade(legs, -0.4)} strokeWidth="1" />
          <line x1="50" y1="93" x2="60" y2="93" stroke={shade(legs, -0.4)} strokeWidth="1" />
        </>
      )}
      <Block
        color={feet}
        front="M33 111 L48 111 L48 123 L32 123 Z"
        side="M44 111 L48 111 L48 123 L44 123 Z"
      />
      <Block
        color={feet}
        front="M48 111 L63 111 L64 123 L48 123 Z"
        side="M59 111 L63 111 L64 123 L59 123 Z"
      />
      <path
        d="M33 111 L48 111 L48 114 L33 114 Z M48 111 L63 111 L63 114 L48 114 Z"
        fill={shade(feet, 0.25)}
      />

      {/* Romp met schouders, veters of platen, riem met hitsplat-gesp */}
      <Block
        color={body}
        front="M31 36 L65 36 L62 75 L34 75 Z"
        side="M56 36 L65 36 L62 75 L56 75 Z"
      />
      {isPlate(eq.body) && (
        <>
          <path
            d="M28 35 L40 33 L40 43 L29 44 Z"
            fill={shade(body, 0.18)}
            stroke={OUTLINE}
            strokeWidth="1"
          />
          <path
            d="M56 33 L68 35 L67 44 L56 43 Z"
            fill={shade(body, -0.2)}
            stroke={OUTLINE}
            strokeWidth="1"
          />
          <path d="M38 50 L58 50 M38 58 L58 58" stroke={shade(body, -0.35)} strokeWidth="1.2" />
        </>
      )}
      {isHide(eq.body) && (
        <path
          d="M47 42 L50 46 L45 50 L50 54 L45 58 L48 62"
          fill="none"
          stroke={shade(body, 0.35)}
          strokeWidth="1"
        />
      )}
      <path d="M34 68 L62 68 L62 74 L34 74 Z" fill="#4a3018" stroke={OUTLINE} strokeWidth="1" />
      <path
        d="M48 66 L50 69 L53 68 L51.5 71 L53 74 L50 73 L48 76 L46.5 73 L43 74 L45 71 L43 68 L46 69 Z"
        fill="#c0281c"
        stroke="#3b0805"
        strokeWidth="0.8"
      />

      {/* Sjaal en amulet */}
      <path d="M36 33 L60 33 L60 39 Q48 43 36 39 Z" fill={SCARF} stroke={OUTLINE} strokeWidth="1" />
      <path d="M54 33 L60 33 L60 39 L54 41 Z" fill={shade(SCARF, -0.25)} />
      {eq.neck && (
        <>
          <path d="M42 40 Q48 47 54 40" fill="none" stroke="#d4af37" strokeWidth="1.2" />
          <circle
            cx="48"
            cy="46"
            r="3.2"
            fill={colorOf(eq.neck, '#d4af37', NECK_PALETTE)}
            stroke={OUTLINE}
            strokeWidth="1"
          />
        </>
      )}

      {/* Hoofd: gezicht met schaduwkant, wenkbrauwen, haar of helm */}
      <path d="M36 9 L60 9 L60 33 L36 33 Z" fill={SKIN} stroke={OUTLINE} strokeWidth="1.2" />
      <path d="M54 9 L60 9 L60 33 L54 33 Z" fill={shade(SKIN, -0.18)} />
      <rect x="40" y="19" width="4" height="3.5" fill="#2a1a0a" />
      <rect x="49" y="19" width="4" height="3.5" fill="#2a1a0a" />
      <path d="M39 17 L45 16 M48 16 L54 17" stroke="#3a250f" strokeWidth="1.4" />
      <path d="M46 23 L47.5 27 L45.5 27" fill="none" stroke={shade(SKIN, -0.35)} strokeWidth="1" />
      <path d="M43 30 L51 30" stroke="#8a4a3a" strokeWidth="1.2" />
      {eq.head ? (
        <Helmet item={eq.head} />
      ) : (
        <path
          d="M35 17 L35 9 Q48 0 61 9 L61 19 L58 13 Q48 9 38 13 Z"
          fill={HAIR}
          stroke={OUTLINE}
          strokeWidth="1"
        />
      )}

      {/* Voorste arm met wapen */}
      <g className="arm" transform={reach}>
        <Block
          color={body}
          front="M59 36 L72 36 L72 45 L59 45 Z"
          side="M59 42 L72 42 L72 45 L59 45 Z"
        />
        <Block
          color={body}
          front="M71 36 L82 37 L82 45 L71 45 Z"
          side="M71 42 L82 42 L82 45 L71 45 Z"
        />
        <path d="M81 36.5 L88 37 L88 45 L81 45 Z" fill={hands} stroke={OUTLINE} strokeWidth="1" />
        {eq.weapon && (
          <WikiSprite
            item={eq.weapon}
            x={72}
            y={kind === 'melee' ? 6 : 20}
            size={32}
            rotate={kind === 'ranged' ? -15 : 0}
            fallback={<FallbackWeapon kind={kind} />}
          />
        )}
      </g>
    </svg>
  );
}
