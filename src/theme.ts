// The app's single theme: a museum gallery — cream walls, gilded frames, deep navy.
import { Platform, type TextStyle } from "react-native";

export const colors = {
  background: "#F5EFE3", // cream wall
  surface: "#FBF7EE", // card / label paper
  surfaceSunken: "#ECE3D2",
  navy: "#14213D", // primary text, primary buttons
  navySoft: "#2B3A5C",
  gold: "#B8923A", // frames, accents
  goldLight: "#D9BF7A",
  goldDark: "#8C6B22",
  text: "#14213D",
  textMuted: "#5E6577",
  textOnNavy: "#F5EFE3",
  border: "#D8CBB0",
  danger: "#9B2C2C",
  success: "#2F6B3B",
} as const;

/** Journey palette: parchment, walnut and gilt frames, velvet covers. */
export const mapColors = {
  parchment: "#EFE3C8",
  parchmentShade: "#E2D1AC",
  parchmentStain: "#D6BF8E",
  ink: "#6B5236", // hand-drawn path and labels
  inkFaint: "rgba(107, 82, 54, 0.25)",
  walnut: "#6E4B2E", // frame of a playable painting
  walnutLight: "#8E6844",
  gilt: "#C9A24B", // frame of a completed painting
  giltLight: "#E8CF8A",
  giltDark: "#8C6B22",
  stone: "#A39C90", // locked
  stoneLight: "#C9C3B8",
  velvet: "#7A2E35", // cloth over closed tiles
  velvetLight: "#934250",
  velvetDark: "#5A1F26",
  glow: "rgba(232, 207, 138, 0.55)",
} as const;

/**
 * The map (specs/013-dark-map): one dark wall behind every section, faint bricks and stars on it, a gold
 * dotted path. Taken from the mockup (specs/013-dark-map/mockups/01-map.png).
 */
export const darkMapColors = {
  background: "#14162E",
  brick: "#25283F",
  star: "#454678",
  dot: "#FCC233", // the path walked
  dotAhead: "#2C3148", // the path still ahead
  shadow: "#0D111A", // under buttons, pedestals and frames
  knight: "#F3E5DB",
  knightShade: "#DDC6C7",
  knightEye: "#202438",
  spark: "#FEC537",
  frame: "#FAE1C0", // the final painting's cream frame
  frameShade: "#DCBA9D",
  puzzle: "#8D73DA", // the puzzle piece on the final painting
  puzzleEdge: "#5E48B0",
  button: "#FEFBF7", // round buttons at the top
  buttonEdge: "#D8D1E8",
  buttonIcon: "#6751BA",
  buttonText: "#2B2547",
  chip: "#FCEADD", // the band's status chip
  chipEdge: "#EBCDB6",
  text: "#F3EEF9",
  textMuted: "#9EA3C0",
} as const;

/**
 * One colour per section of the map, given out in map order (features/map/section-theme.ts) and repeated
 * when the sections run out. accent: playable steps and the pedestal's top; accentDark: their sides and
 * the band at the top (white text on it); bandEdge: the band's darker bottom edge and the text on its
 * cream chip. The only place section colours are defined: to move them to the database, return these
 * fields with each section instead.
 */
export const sectionPalettes = [
  { name: "violet", accent: "#8670C8", accentDark: "#473D85", bandEdge: "#2B2360" },
  { name: "teal", accent: "#2EB8A6", accentDark: "#17675E", bandEdge: "#0C423C" },
  { name: "coral", accent: "#F07A5F", accentDark: "#9A3A28", bandEdge: "#662418" },
  { name: "azure", accent: "#4C93E6", accentDark: "#22528F", bandEdge: "#143561" },
  { name: "rose", accent: "#E06AA3", accentDark: "#8C2E5E", bandEdge: "#5E1A3D" },
  { name: "lime", accent: "#78BE4E", accentDark: "#3D6D22", bandEdge: "#264714" },
] as const;

/** Steps of the map that do not take their section's colour: solved ones (a gold coin) and locked ones. */
export const stepColors = {
  completed: { top: "#FEC83B", base: "#EB8C1E", icon: "#E4861C" },
  locked: { top: "#2A2F45", base: "#1E2233", icon: "#4B5170" },
} as const;

/** The tab bar: a dark rounded bar on the map's wall, the open tab on a lighter purple. */
export const tabBarColors = {
  wall: "#14162E", // darkMapColors.background
  bar: "#212543",
  border: "#34365E",
  selected: "#524C8F",
  label: "#FFFFFF",
} as const;

/**
 * Chess board (specs/014-puzzle-screen): lavender and violet squares in a violet frame, the same on every
 * section. Gold for the last move, teal for hints, colour marks for feedback.
 */
export const boardColors = {
  light: "#B9A8F0",
  dark: "#7D63D8",
  lastMove: "rgba(255, 222, 110, 0.78)",
  check: "#E0525A",
  selected: "rgba(20, 22, 46, 0.28)",
  // Hints in teal, so they never read as the gold last-move highlight.
  hint: "rgba(30, 197, 170, 0.7)",
  hintTarget: "rgba(30, 197, 170, 0.45)",
  correct: "rgba(64, 190, 110, 0.6)",
  wrong: "rgba(224, 82, 90, 0.65)",
  // Squares the selected piece can move to: a dot, or a ring around a piece it can take.
  legalTarget: "rgba(20, 22, 46, 0.32)",
  // Square names on the edge: each square's opposite colour, faint.
  coordinateOnLight: "rgba(78, 56, 170, 0.8)",
  coordinateOnDark: "rgba(232, 225, 255, 0.85)",
  // Pieces: ivory and ink, until the user's piece art (assets/pieces) replaces them.
  whitePiece: "#FDFAF3",
  whitePieceLine: "#14213D",
  blackPiece: "#2B3040",
  blackPieceLine: "#0E1526",
  blackPieceDetail: "#EADFC6",
} as const;

/** The puzzle screen and its result (specs/014-puzzle-screen), on the map's dark wall. */
export const puzzleColors = {
  wall: "#14162E", // darkMapColors.background
  text: "#FFFFFF",
  meta: "#B49CFF", // theme and rating under the title
  metaIcon: "#FCC233",
  divider: "#4A4380",
  button: "#7B5CE6", // the back button and the moves pill
  buttonEdge: "#5238B8",
  frame: "#6B4CD9", // the board's frame
  frameEdge: "#4A2FB0",
  sparkle: "#7E5FE8",
  hint: "#FFD43B", // the hint and continue buttons
  hintEdge: "#F2961C",
  hintText: "#2A2460",
  disabled: "#2E3352",
  disabledEdge: "#22263E",
  disabledText: "#7C82A6",
  card: "#212543", // result cards
  cardBorder: "#34365E",
  correct: "#6EE7A0",
  wrong: "#FF7A7A",
} as const;

/**
 * Onboarding: a toy-like look apart from the museum theme. Sunny yellow wall, cream card, flat colour
 * buttons on a hard drop shadow. The shadow is a dark tint, so it reads on the card and on the wall alike.
 */
export const playColors = {
  wall: "#FFD84A",
  card: "#FFFCEF",
  well: "#ECE7D8", // sunken field inside the card
  ink: "#4A3F55", // text
  inkSoft: "#7D7287",
  shadow: "rgba(74, 63, 85, 0.2)",
  coral: "#F2625A", // titles, ribbon
  coralDark: "#D8473F",
  teal: "#1EC5DA", // main buttons, badge
  lime: "#A8DA2C",
  purple: "#B07CD6",
  disabled: "#D6D1C4",
  onColor: "#FFFFFF",
} as const;

/** Rounded Google fonts of the onboarding: Lilita One for headings and buttons, Fredoka for text. */
export const playFonts = {
  heading: "LilitaOne_400Regular",
  body: "Fredoka_500Medium",
  bodyBold: "Fredoka_600SemiBold",
} as const;

export const fonts = {
  // Cormorant Garamond: museum-label serif for titles. Body text uses the system font.
  display: "CormorantGaramond_600SemiBold",
  displayBold: "CormorantGaramond_700Bold",
  displayItalic: "CormorantGaramond_500Medium_Italic",
  body: Platform.select({ ios: "System", default: undefined }),
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;

export const typography = {
  hero: { fontFamily: fonts.displayBold, fontSize: 40, lineHeight: 44, color: colors.navy },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 34, color: colors.navy },
  subtitle: { fontFamily: fonts.displayItalic, fontSize: 20, lineHeight: 26, color: colors.goldDark },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  label: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, letterSpacing: 1.6, fontWeight: "600", color: colors.goldDark, textTransform: "uppercase" },
  button: { fontFamily: fonts.body, fontSize: 17, fontWeight: "600" },
} satisfies Record<string, TextStyle>;

export const theme = { colors, mapColors, darkMapColors, sectionPalettes, stepColors, tabBarColors, boardColors, puzzleColors, playColors, fonts, playFonts, spacing, radius, typography };
