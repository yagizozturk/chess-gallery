import type { LucideIcon } from "lucide-react-native";
import Bomb from "lucide-react-native/icons/bomb";
import BookOpen from "lucide-react-native/icons/book-open";
import Landmark from "lucide-react-native/icons/landmark";
import Search from "lucide-react-native/icons/search";
import { View } from "react-native";
import Svg, { Circle, Path, Polygon, Rect } from "react-native-svg";

import type { BonusGameType, WheelStatus } from "@/api/types";
import { WHEEL_GAMES } from "@/features/bonus/wheel";
import { bonusColors } from "@/theme";

// Every picture of the bonus games (specs/036-bonus-games): placeholders drawn in code until the final SVGs
// come. Replace the drawings here; nothing else knows what they look like. Each fills a square box.

const GAME_ICONS: Record<BonusGameType, LucideIcon> = {
  check_bombs: Bomb,
  find_blunder: Search,
  famous_game: Landmark,
  opening: BookOpen,
};

/** A game's icon on a disc of its slice's colour. */
export function GameBadge({ game, size }: { game: BonusGameType; size: number }) {
  const Icon = GAME_ICONS[game];
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: bonusColors.slices[game] }}
    >
      <Icon size={size * 0.52} strokeWidth={2.6} color={bonusColors.icon} />
    </View>
  );
}

/** A slice of a wheel centred on (0, 0), clockwise from `from` to `to` degrees, 0 at the top. */
function slicePath(radius: number, from: number, to: number): string {
  const at = (degrees: number) => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return `${radius * Math.cos(angle)} ${radius * Math.sin(angle)}`;
  };
  return `M0 0 L${at(from)} A${radius} ${radius} 0 0 1 ${at(to)} Z`;
}

/** The wheel on the map, grey while locked. */
export function MapWheelArt({ look, size }: { look: WheelStatus; size: number }) {
  const locked = look === "locked";
  const slices = [...WHEEL_GAMES, ...WHEEL_GAMES];
  const sweep = 360 / slices.length;
  const rim = locked ? bonusColors.lockedLight : bonusColors.rim;
  return (
    <Svg width={size} height={size} viewBox="-32 -32 64 64">
      <Circle r={29} cy={2.5} fill={locked ? bonusColors.lockedDark : bonusColors.rimEdge} />
      <Circle r={29} fill={rim} />
      {slices.map((game, i) => (
        <Path
          key={i}
          d={slicePath(24, i * sweep, (i + 1) * sweep)}
          fill={locked ? (i % 2 ? bonusColors.lockedLight : bonusColors.locked) : bonusColors.slices[game]}
        />
      ))}
      <Circle r={6} fill={locked ? bonusColors.lockedDark : bonusColors.rim} />
      <Polygon points="-6,-32 6,-32 0,-20" fill={locked ? bonusColors.lockedLight : bonusColors.icon} />
    </Svg>
  );
}

/** The wheel that spins: one slice per game, its icon on it. The pointer is apart, as it stands still. */
export function BigWheelArt({ size }: { size: number }) {
  const sweep = 360 / WHEEL_GAMES.length;
  const icon = size * 0.17;
  const reach = size * 0.27;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="-100 -100 200 200">
        <Circle r={99} fill={bonusColors.rimEdge} />
        <Circle r={95} fill={bonusColors.rim} />
        {WHEEL_GAMES.map((game, i) => (
          <Path key={game} d={slicePath(86, i * sweep, (i + 1) * sweep)} fill={bonusColors.slices[game]} />
        ))}
        <Circle r={17} fill={bonusColors.rimEdge} />
        <Circle r={14} fill={bonusColors.rim} />
      </Svg>
      {WHEEL_GAMES.map((game, i) => {
        const Icon = GAME_ICONS[game];
        const middle = (i + 0.5) * sweep;
        const angle = ((middle - 90) * Math.PI) / 180;
        return (
          <View
            key={game}
            style={{
              position: "absolute",
              left: size / 2 + reach * Math.cos(angle) - icon / 2,
              top: size / 2 + reach * Math.sin(angle) - icon / 2,
              transform: [{ rotate: `${middle}deg` }],
            }}
          >
            <Icon size={icon} strokeWidth={2.6} color={bonusColors.icon} />
          </View>
        );
      })}
    </View>
  );
}

export function WheelPointer({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M4 4 H36 L20 38 Z" fill={bonusColors.icon} stroke={bonusColors.rimEdge} strokeWidth={3} strokeLinejoin="round" />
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
