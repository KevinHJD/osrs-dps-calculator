import { useState } from 'react';
import type { EquipmentPiece, Player } from '../../engine';
import { wikiImage } from '../labels';

/*
 * Poppetje in blokkige OSRS-stijl dat de gekozen gear "draagt": kleuren en vormen komen uit de
 * itemnamen (materiaal, type helm, robe of broek), het wapen en het schild zijn de plaatjes van de
 * wiki. Het is een eigen tekening, geen model uit de game.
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

/** Kleur van een amulet of ring (klein accent op de borst). */
const NECK_PALETTE: readonly [RegExp, string][] = [
  [/glory/i, '#2a6fd1'],
  [/fury|rancour/i, '#d4af37'],
  [/torture/i, '#a3241a'],
  [/anguish/i, '#3f9a3f'],
  [/occult/i, '#7a3aa0'],
  [/salve/i, '#9fbfa0'],
  [/power|strength|accuracy/i, '#c03030'],
];

const SKIN = '#e0ac7e';
const OUTLINE = '#1a120a';

/** Vaste kleur voor onbekende items, afgeleid van de naam (dezelfde naam geeft dezelfde kleur). */
function hashColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `hsl(${Math.abs(hash) % 360} 30% 38%)`;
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

/** Plaatje van de wiki in de tekening, met een getekende vorm als het plaatje niet laadt. */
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
  fallback: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (failed || !item.image) return <>{fallback}</>;
  return (
    <image
      href={wikiImage(item.image)}
      x={x}
      y={y}
      width={size}
      height={size}
      transform={`rotate(${rotate} ${x + size / 2} ${y + size / 2})`}
      onError={() => setFailed(true)}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

function FallbackWeapon({ kind }: { kind: FighterKind }) {
  if (kind === 'ranged') {
    return (
      <g>
        <path d="M80 26 Q92 46 80 66" fill="none" stroke="#7a5528" strokeWidth="3" />
        <line x1="80" y1="26" x2="80" y2="66" stroke="#e8e0c8" strokeWidth="1" />
      </g>
    );
  }
  if (kind === 'magic') {
    return (
      <g>
        <line x1="80" y1="14" x2="74" y2="78" stroke="#6b4a24" strokeWidth="3" />
        <circle cx="80" cy="13" r="4.5" fill="#7fd0ff" />
      </g>
    );
  }
  return (
    <g>
      <line
        x1="74"
        y1="44"
        x2="86"
        y2="10"
        stroke="#c9d1d9"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <line x1="69" y1="42" x2="80" y2="48" stroke="#5a3d1e" strokeWidth="3" />
    </g>
  );
}

function Helmet({ item }: { item: EquipmentPiece }) {
  const color = colorOf(item, '#777');
  switch (helmShape(item)) {
    case 'hood':
      return (
        <g>
          <path
            d="M31 31 L31 12 Q45 0 59 12 L59 31 L54 31 L54 16 L36 16 L36 31 Z"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
        </g>
      );
    case 'hat':
      return (
        <g>
          <rect
            x="30"
            y="9"
            width="30"
            height="5"
            rx="1"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
          <path d="M35 10 L45 -2 L55 10 Z" fill={color} stroke={OUTLINE} strokeWidth="1.5" />
        </g>
      );
    case 'mask':
      return (
        <g>
          <rect
            x="33"
            y="6"
            width="24"
            height="25"
            rx="4"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
          <rect x="37" y="15" width="5" height="3" fill="#111" />
          <rect x="48" y="15" width="5" height="3" fill="#111" />
        </g>
      );
    case 'med':
      return (
        <g>
          <path
            d="M32 19 L32 10 Q45 1 58 10 L58 19 Z"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
          <rect
            x="43.5"
            y="17"
            width="3"
            height="7"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1"
          />
        </g>
      );
    default:
      return (
        <g>
          <rect
            x="32"
            y="5"
            width="26"
            height="27"
            rx="5"
            fill={color}
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
          <rect x="36" y="15" width="18" height="3.5" rx="1" fill="#111" />
          <line x1="45" y1="19" x2="45" y2="29" stroke={OUTLINE} strokeWidth="1" />
        </g>
      );
  }
}

/** Het poppetje met de uitrusting van de speler. */
export function GearFigure({ player, kind }: { player: Player; kind: FighterKind }) {
  const eq = player.equipment;
  const body = colorOf(eq.body, '#c8b07a');
  const legs = colorOf(eq.legs, '#5a4030');
  const feet = colorOf(eq.feet, '#3a2a1a');
  const hands = eq.hands ? colorOf(eq.hands, SKIN) : SKIN;
  const reach = kind === 'melee' ? 'rotate(-35 58 38)' : 'rotate(-8 58 38)';

  return (
    <svg className="fighter" viewBox="0 0 96 130" aria-hidden="true">
      <ellipse cx="45" cy="126" rx="22" ry="3.5" fill="rgb(0 0 0 / 25%)" />

      {eq.cape && (
        <path
          d="M31 34 L59 34 L65 100 Q45 106 25 100 Z"
          fill={colorOf(eq.cape, '#6b4a2a')}
          stroke={OUTLINE}
          strokeWidth="1.5"
        />
      )}

      {/* Achterste arm, met schild */}
      <rect
        x="23"
        y="35"
        width="9"
        height="30"
        rx="3"
        fill={body}
        stroke={OUTLINE}
        strokeWidth="1.5"
      />
      <rect
        x="23.5"
        y="63"
        width="8"
        height="7"
        rx="2"
        fill={hands}
        stroke={OUTLINE}
        strokeWidth="1"
      />
      {eq.shield && (
        <WikiSprite
          item={eq.shield}
          x={8}
          y={38}
          size={26}
          rotate={0}
          fallback={
            <path
              d="M14 40 L32 40 L32 54 Q23 68 14 54 Z"
              fill={colorOf(eq.shield, '#777')}
              stroke={OUTLINE}
              strokeWidth="1.5"
            />
          }
        />
      )}

      {/* Benen of robe, en laarzen */}
      {isSkirt(eq.legs) ? (
        <path d="M31 68 L59 68 L63 106 L27 106 Z" fill={legs} stroke={OUTLINE} strokeWidth="1.5" />
      ) : (
        <>
          <rect
            x="33"
            y="68"
            width="11"
            height="38"
            rx="2"
            fill={legs}
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
          <rect
            x="46"
            y="68"
            width="11"
            height="38"
            rx="2"
            fill={legs}
            stroke={OUTLINE}
            strokeWidth="1.5"
          />
        </>
      )}
      <rect
        x="31"
        y="104"
        width="14"
        height="10"
        rx="2"
        fill={feet}
        stroke={OUTLINE}
        strokeWidth="1.5"
      />
      <rect
        x="45"
        y="104"
        width="14"
        height="10"
        rx="2"
        fill={feet}
        stroke={OUTLINE}
        strokeWidth="1.5"
      />

      {/* Romp, riem en amulet */}
      <path d="M30 33 L60 33 L58 70 L32 70 Z" fill={body} stroke={OUTLINE} strokeWidth="1.5" />
      <rect x="32" y="64" width="26" height="5" fill="#4a3018" />
      {eq.neck && (
        <>
          <path d="M39 33 Q45 41 51 33" fill="none" stroke="#d4af37" strokeWidth="1.2" />
          <circle
            cx="45"
            cy="40"
            r="3"
            fill={colorOf(eq.neck, '#d4af37', NECK_PALETTE)}
            stroke={OUTLINE}
            strokeWidth="1"
          />
        </>
      )}

      {/* Hoofd: gezicht, haar of helm */}
      <rect
        x="34"
        y="8"
        width="22"
        height="23"
        rx="3"
        fill={SKIN}
        stroke={OUTLINE}
        strokeWidth="1.5"
      />
      <rect x="38" y="17" width="4" height="3" fill="#2a1a0a" />
      <rect x="48" y="17" width="4" height="3" fill="#2a1a0a" />
      {eq.head ? (
        <Helmet item={eq.head} />
      ) : (
        <path d="M33 15 L33 9 Q45 1 57 9 L57 15 Q45 10 33 15 Z" fill="#6b4a24" />
      )}

      {/* Voorste arm met wapen */}
      <g className="arm" transform={reach}>
        <rect
          x="55"
          y="34"
          width="22"
          height="9"
          rx="3"
          fill={body}
          stroke={OUTLINE}
          strokeWidth="1.5"
        />
        <rect
          x="74"
          y="34"
          width="8"
          height="9"
          rx="2"
          fill={hands}
          stroke={OUTLINE}
          strokeWidth="1"
        />
        {eq.weapon ? (
          <WikiSprite
            item={eq.weapon}
            x={66}
            y={kind === 'melee' ? 8 : 20}
            size={30}
            rotate={kind === 'ranged' ? -15 : 0}
            fallback={<FallbackWeapon kind={kind} />}
          />
        ) : null}
      </g>
    </svg>
  );
}
