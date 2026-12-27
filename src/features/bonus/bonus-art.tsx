import type { LucideIcon } from "lucide-react-native";
import Bomb from "lucide-react-native/icons/bomb";
import Crown from "lucide-react-native/icons/crown";
import Landmark from "lucide-react-native/icons/landmark";
import Search from "lucide-react-native/icons/search";
import { View } from "react-native";
import Svg, { Circle, G, Path, Polygon, Rect } from "react-native-svg";

import type { BonusGameType, BonusKind } from "@/api/types";
import { WHEEL_GAMES } from "@/features/bonus/wheel";
import { bonusColors } from "@/theme";

// Every picture of the bonus games (specs/034-bonus-games). Placeholders drawn in code until the final
// SVGs come: replace the drawings here, nothing else knows what they look like. Each fills a square box.

/** The game's icon, on the wheel's slices and over its title. */
export const GAME_ICONS: Record<BonusGameType, LucideIcon> = {
  check_bombs: Bomb,
  find_blunder: Search,
  finish_like_master: Crown,
  famous_game: Landmark,
};

export type BonusLook = "locked" | "open" | "won";

export function BonusArt({ kind, look, size }: { kind: BonusKind; look: BonusLook; size: number }) {
  return kind === "chest" ? <ChestArt look={look} size={size} /> : <SmallWheelArt look={look} size={size} />;
}

/** The chest: shut, or, once won, with its lid up and gold inside. */
function ChestArt({ look, size }: { look: BonusLook; size: number }) {
  const locked = look === "locked";
  const wood = locked ? bonusColors.locked : bonusColors.wood;
  const dark = locked ? bonusColors.lockedDark : bonusColors.woodDark;
  const metal = locked ? bonusColors.lockedLight : bonusColors.metal;
  const metalDark = locked ? bonusColors.lockedDark : bonusColors.metalDark;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      {look === "won" ? (
        <>
          <Path d="M10 24 L14 8 H50 L54 24 Z" fill={dark} />
          <Path d="M16 21 L19 11 H45 L48 21 Z" fill={wood} />
          <Path d="M12 32 C16 20 24 24 28 20 C34 16 38 24 44 21 C50 22 52 28 52 32 Z" fill={metal} />
        </>
      ) : (
        <>
          <Path d="M6 32 V24 C6 14 14 10 22 10 H42 C50 10 58 14 58 24 V32 Z" fill={wood} />
          <Path d="M16 10.6 H22 V32 H16 Z M42 10 H48 V32 H42 Z" fill={metal} />
        </>
      )}
      <Rect x={6} y={32} width={52} height={24} rx={4} fill={wood} />
      <Rect x={6} y={50} width={52} height={6} rx={3} fill={dark} />
      <Rect x={16} y={32} width={6} height={24} fill={metal} />
      <Rect x={42} y={32} width={6} height={24} fill={metal} />
      <Rect x={6} y={30} width={52} height={5} fill={metalDark} />
      <Rect x={26} y={27} width={12} height={15} rx={3} fill={metal} />
      <Circle cx={32} cy={33} r={2.4} fill={dark} />
      <Rect x={31} y={33} width={2} height={5} fill={dark} />
    </Svg>
  );
}

/** A slice of a wheel centred on (0, 0), clockwise from `from` to `to` degrees, 0 at the top. */
function slicePath(radius: number, from: number, to: number): string {
  const at = (degrees: number) => {
    const a = ((degrees - 90) * Math.PI) / 180;
    return `${radius * Math.cos(a)} ${radius * Math.sin(a)}`;
  };
  return `M0 0 L${at(from)} A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)} Z`;
}

function SmallWheelArt({ look, size }: { look: BonusLook; size: number }) {
  const locked = look === "locked";
  const count = 8;
  const greys = [bonusColors.locked, bonusColors.lockedLight];
  return (
    <Svg width={size} height={size} viewBox="-32 -32 64 64">
      <Circle r={29} cy={2.5} fill={locked ? bonusColors.lockedDark : bonusColors.metalDark} />
      <Circle r={29} fill={locked ? bonusColors.lockedLight : bonusColors.metal} />
      {Array.from({ length: count }, (_, i) => (
        <Path
          key={i}
          d={slicePath(24, (i * 360) / count, ((i + 1) * 360) / count)}
          fill={locked ? greys[i % 2] : bonusColors.slices[i % bonusColors.slices.length]}
        />
      ))}
      <Circle r={6} fill={locked ? bonusColors.lockedDark : bonusColors.metal} />
      <Polygon points="-6,-32 6,-32 0,-20" fill={locked ? bonusColors.lockedLight : "#FFFFFF"} />
    </Svg>
  );
}

/** The wheel of the bonus screen: one slice per game, its icon on it. The pointer is drawn apart (it stands still). */
export function BigWheelArt({ size }: { size: number }) {
  const sweep = 360 / WHEEL_GAMES.length;
  const icon = size * 0.17;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="-100 -100 200 200">
        <Circle r={99} fill={bonusColors.metalDark} />
        <Circle r={95} fill={bonusColors.metal} />
        {WHEEL_GAMES.map((game, i) => (
          <Path key={game} d={slicePath(86, i * sweep, (i + 1) * sweep)} fill={bonusColors.slices[i % bonusColors.slices.length]} />
        ))}
        <G>
          <Circle r={17} fill={bonusColors.metalDark} />
          <Circle r={14} fill={bonusColors.metal} />
        </G>
      </Svg>
      {WHEEL_GAMES.map((game, i) => {
        const Icon = GAME_ICONS[game];
        const middle = (i + 0.5) * sweep;
        const a = ((middle - 90) * Math.PI) / 180;
        const r = size * 0.27;
        return (
          <View
            key={game}
            style={{
              position: "absolute",
              left: size / 2 + r * Math.cos(a) - icon / 2,
              top: size / 2 + r * Math.sin(a) - icon / 2,
              transform: [{ rotate: `${middle}deg` }],
            }}
          >
            <Icon size={icon} strokeWidth={2.6} color={bonusColors.sliceIcon} />
          </View>
        );
      })}
    </View>
  );
}

export function WheelPointer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M4 4 H36 L20 38 Z" fill="#FFFFFF" stroke={bonusColors.metalDark} strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}

/** A bomb on a square of the board. */
export function BombArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M26 13 C28 7 32 6 34 9" stroke={bonusColors.fuse} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <Circle cx={35} cy={9} r={3.4} fill={bonusColors.fuse} />
      <Rect x={22} y={10} width={8} height={7} rx={1.5} fill={bonusColors.bomb} transform="rotate(35 26 13)" />
      <Circle cx={18} cy={24} r={12.5} fill={bonusColors.bomb} />
      <Circle cx={13.5} cy={19.5} r={3} fill={bonusColors.bombShine} />
    </Svg>
  );
}
