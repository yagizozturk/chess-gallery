// The app's look (specs/015-dark-screens): the map's dark wall behind every screen, dark raised cards,
// violet accents, a yellow main button, rounded Lilita One / Fredoka type. The map, the puzzle and the
// board keep palettes of their own below.
import type { TextStyle } from "react-native";

export const colors = {
  background: "#14162E", // the map's wall
  surface: "#212543", // cards
  surfaceSunken: "#1A1D38", // fields and wells inside a card
  surfacePressed: "#2B2F55",
  border: "#34365E",
  cardEdge: "#0D111A", // the darker bottom edge under cards and chunky buttons
  text: "#FFFFFF",
  textMuted: "#9EA3C0",
  accent: "#B49CFF", // labels and subtitles
  violet: "#7B5CE6", // secondary buttons, selected states
  violetEdge: "#5238B8",
  yellow: "#FFD43B", // the main button
  yellowEdge: "#F2961C",
  onYellow: "#2A2460",
  gold: "#FCC233", // icons, coins
  disabled: "#2E3352",
  disabledEdge: "#22263E",
  disabledText: "#7C82A6",
  danger: "#FF7A7A",
  // The red button (Log out): a muted coral, warm enough for the violet wall, not a siren red.
  dangerFace: "#D9566B",
  dangerEdge: "#9E3548",
  success: "#6EE7A0",
  backdrop: "rgba(8, 9, 24, 0.72)", // behind modals
} as const;

/** The paper of the confetti burst when a painting is won (components/confetti.tsx). */
export const confettiColors = ["#FFD43B", "#B49CFF", "#7B5CE6", "#FF7AB6", "#6EE7A0", "#5CC8FF", "#FF9F43"] as const;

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
  // The theatre curtain over closed tiles, after assets/map/locked-frame.png: crimson drapes on pleats.
  curtainDark: "#4A0916",
  curtain: "#7E1527",
  curtainLight: "#B0243C",
  curtainBack: "#5E0E1D",
  curtainBackLight: "#7A1526",
  curtainShadow: "#2E0510",
  glow: "rgba(232, 207, 138, 0.55)",
} as const;

/**
 * The map (specs/013-dark-map): one dark wall behind every section, faint stars on it (no bricks), a gold
 * dotted path. Taken from the mockup (specs/013-dark-map/mockups/01-map.png).
 */
export const darkMapColors = {
  background: "#14162E",
  star: "#454678",
  shadow: "#0D111A", // under buttons and frames
  spark: "#FEC537",
  frame: "#FAE1C0", // the final painting's cream frame
  frameShade: "#DCBA9D",
  button: "#FEFBF7", // round buttons at the top
  buttonEdge: "#D8D1E8",
  buttonIcon: "#6751BA",
  buttonText: "#2B2547",
  chip: "#FCEADD", // the band's status chip
  chipEdge: "#EBCDB6",
  text: "#F3EEF9",
  textMuted: "#9EA3C0",
  // Steps not reached yet, in every section: grey, so the coloured (solved and playable) ones stand out.
  lockedStep: "#3A3D54",
  lockedStepEdge: "#282A3E",
  lockedStepIcon: "#62667F",
} as const;

/**
 * The step to play, in every section: a gold coin with a white play triangle and a soft golden glow
 * around it (features/map/step-node.tsx). light: the face's bright middle; rim: its darker edge; base:
 * the coin's side; glow: the halo on the wall.
 */
export const currentStepColors = {
  top: "#FFC22E",
  light: "#FFE27A",
  rim: "#F5A91B",
  base: "#D4870A",
  icon: "#FFFFFF",
  glow: "#FFC23A",
} as const;

/**
 * One colour per section of the map, given out in map order (features/map/section-theme.ts) and repeated
 * when the sections run out. accent: playable steps and the ring around the step to play; accentDark: their sides and
 * the band at the top (white text on it); bandEdge: the band's darker bottom edge and the text on its
 * cream chip. Every step of the section takes its colour, the state told by the tone: completed, a
 * dark tone with a light tick; locked, the colour faded into the wall. The only place section colours
 * are defined: to move them to the database, return these fields with each section instead.
 */
export const sectionPalettes = [
  {
    name: "violet",
    accent: "#8670C8",
    accentDark: "#473D85",
    bandEdge: "#2B2360",
  },
  {
    name: "teal",
    accent: "#2EB8A6",
    accentDark: "#17675E",
    bandEdge: "#0C423C",
  },
  {
    name: "coral",
    accent: "#F07A5F",
    accentDark: "#9A3A28",
    bandEdge: "#662418",
  },
  {
    name: "azure",
    accent: "#4C93E6",
    accentDark: "#22528F",
    bandEdge: "#143561",
  },
  {
    name: "rose",
    accent: "#E06AA3",
    accentDark: "#8C2E5E",
    bandEdge: "#5E1A3D",
  },
  {
    name: "lime",
    accent: "#78BE4E",
    accentDark: "#3D6D22",
    bandEdge: "#264714",
  },
] as const;

/** The band's "Guess the Painting" button: a gold coin. */
export const guessChipColors = { face: "#FEC83B", edge: "#EB8C1E" } as const;

/** The tab bar: a dark rounded bar on the map's wall, the open tab on a lighter purple. */
export const tabBarColors = {
  wall: "#14162E", // darkMapColors.background
  bar: "#212543",
  border: "#34365E",
  selected: "#524C8F",
  label: "#FFFFFF",
} as const;

/**
 * The painting screens (specs/032-painting-screens): the gallery's painting and "Painting unlocked!" on
 * the map. Gold frame, light and velvet rope after assets/painting/*.svg; the rest of the
 * screen (cards, buttons, text) takes `colors`.
 */
export const paintingScreenColors = {
  /** The gold metal: laurels, posts, museum icon, sparkles (top to bottom). */
  gold: ["#FFEB87", "#FFCC30", "#FFB512", "#FFD539"],
  goldShine: "#FFF2A8",
  laurel: "#FFCD27",
  laurelStem: "#FFCA2B",
  frame: "#FFBA18",
  /** The thin cream mat between the gold and the painting. */
  frameMat: "#FFF1CC",
  frameShadow: "#080623",
  /** The light from above (spotlight.svg), from its bright middle out. */
  spotlight: ["#FFF5B4", "#FFCF75", "#FFAC62", "#FF9D63", "#FF9460"],
  /** The violet glow behind the frame (violet-halo.svg). */
  halo: ["#D080FF", "#AA54FF", "#9242FF"],
  /** The faint violet glow at the top of every painting screen. */
  topGlow: "#5B3BC4",
  velvet: ["#AD0647", "#E41259", "#B40445"],
  plaque: ["#FFF1BD", "#FFDA90"],
  plaqueEdge: "#FFF3D0",
  plaqueText: "#2B2547",
  plaqueSubtext: "#5A4A2E",
  /** Fact headings on the card, in turn: green, yellow, lilac. */
  factHeadings: ["#6EE7A0", "#FFD43B", "#C9B2FF"],
} as const;

/**
 * The board's squares (specs/021-board-themes): the player picks one on the Profile → Board colour, sage
 * (the first) until they do. Each square name takes the opposite square's colour; the frame and its deeper bottom edge
 * are darker shades of the dark square.
 */
export const boardThemes = [
  { id: "sage", light: "#C8D5C2", dark: "#7C9677", coordinateOnLight: "#5E7859", coordinateOnDark: "#E2EBDE", frame: "#5D7658", frameEdge: "#43573F" },
  { id: "lavender", light: "#B9A8F0", dark: "#7D63D8", coordinateOnLight: "rgba(78, 56, 170, 0.8)", coordinateOnDark: "rgba(232, 225, 255, 0.85)", frame: "#6B4CD9", frameEdge: "#4A2FB0" },
  { id: "walnut", light: "#EED8B8", dark: "#AE7D56", coordinateOnLight: "#946541", coordinateOnDark: "#F5E6CF", frame: "#8A5A36", frameEdge: "#64401F" },
  { id: "maple", light: "#F5E3C3", dark: "#CF9257", coordinateOnLight: "#B27438", coordinateOnDark: "#FBEFD9", frame: "#A86A30", frameEdge: "#7C4A1C" },
  { id: "ocean", light: "#D8E4F0", dark: "#6E93C2", coordinateOnLight: "#4F76A8", coordinateOnDark: "#E8F0F8", frame: "#4C72A6", frameEdge: "#345484" },
  { id: "meadow", light: "#EBF0D0", dark: "#7C9E58", coordinateOnLight: "#5F8040", coordinateOnDark: "#F4F7E4", frame: "#5A7D3C", frameEdge: "#405C28" },
  { id: "marble", light: "#DFE1E6", dark: "#959AA6", coordinateOnLight: "#717684", coordinateOnDark: "#F0F1F4", frame: "#6E7381", frameEdge: "#4F5360" },
  { id: "rose", light: "#F6D7E0", dark: "#CC8199", coordinateOnLight: "#A9607A", coordinateOnDark: "#FBE9EE", frame: "#A85C76", frameEdge: "#7F4157" },
  { id: "coral", light: "#F7D8D0", dark: "#D4705C", coordinateOnLight: "#B5523F", coordinateOnDark: "#FCEBE6", frame: "#AE4F3C", frameEdge: "#82372A" },
  { id: "dusk", light: "#9CA5C9", dark: "#515C8E", coordinateOnLight: "#3D4775", coordinateOnDark: "#C9CFE6", frame: "#3B4572", frameEdge: "#283053" },
] as const;

export type BoardTheme = (typeof boardThemes)[number];
export type BoardThemeId = BoardTheme["id"];

/**
 * Chess board (specs/014-puzzle-screen): the squares and the frame come from boardThemes. Gold for the
 * last move, teal for hints, colour marks for feedback.
 */
export const boardColors = {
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
  // The pieces' own colours (assets/pieces: ivory and charcoal), for effects that take a piece's colour.
  whitePiece: "#FDFAF3",
  blackPiece: "#2B3040",
  // Board effects (specs/019-board-effects). A move: a warm white trail, a light column, a glowing square.
  effectTrail: "#FFF4CF",
  effectLight: "#FFF8E1",
  effectGlow: "#FFE27A",
  // A capture: gold sparks among the taken piece's own colour, a pale ring, a star of gold rays.
  effectSpark: "#FFD43B",
  effectRing: "#FFF6D8",
  effectStar: "#FFE066",
  // Check: a red beam to the king, a red badge, the king's square beating red.
  checkBeam: "#FF4D5E",
  checkGlow: "#FF3348",
  checkBadge: "#E0303F",
  checkBadgeText: "#FFFFFF",
  // A pin in orange (lock and line); a threatened piece's square and the knight's L in red.
  pinLine: "#FF9F1C",
  pinBadge: "#FF8A00",
  pinIcon: "#FFFFFF",
  threat: "rgba(255, 51, 72, 0.55)",
  threatArrow: "#FF4D5E",
  // The opponent gives up: a white flag on a pale pole, a white speech bubble.
  flagCloth: "#FFFFFF",
  flagPole: "#D9CBB5",
  bubble: "#FFFFFF",
  bubbleText: "#2A2460",
} as const;

/** The puzzle screen and its result (specs/014-puzzle-screen), on the map's dark wall. */
export const puzzleColors = {
  wall: "#14162E", // darkMapColors.background
  text: "#FFFFFF",
  meta: "#B49CFF", // the theme under the board
  metaIcon: "#FCC233",
  button: "#7B5CE6", // the back button and the moves pill
  buttonEdge: "#5238B8",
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
  // Board effects (specs/019-board-effects): the texts over and above the board.
  combo: "#FFD43B", // "x2" over the piece
  material: "#FFD43B", // "MATERIAL +9"
  effectOutline: "#1B1440", // dark edge around effect texts, so they read over any square
  markGood: "#6EE7A0", // "!"
  markBrilliant: "#1EC5DA", // "!!"
  markBad: "#FF5A6A", // "??"
  markText: "#FFFFFF",
  speedLine: "rgba(255, 255, 255, 0.55)",
  // The mentor's bubble over the board (specs/020-mentor-bubble): cream, dark letters.
  bubble: "#FBF3E8",
  bubbleText: "#1F1B4D", // the status
  bubbleCorrect: "#1F9D55",
  bubbleLabel: "#6B4CD9", // "FORK!", "CHECKMATE!"
  bubbleCombo: "#F2861C", // "COMBO x3"
} as const;

/** The paint tube of the titles (specs/035-title-bar): the painting's cream frame, a dark inside, violet paint. */
export const tubeColors = {
  frame: "#FAE1C0", // darkMapColors.frame
  frameEdge: "#DCBA9D", // darkMapColors.frameShade
  empty: "#0D0F26",
  paintTop: "#9A63F5",
  paintBottom: "#5B2BD6",
  film: "#B892FF", // the lighter wave behind the surface
  gleam: "rgba(255, 255, 255, 0.35)",
  shine: "rgba(255, 255, 255, 0.55)", // a level passed
  halo: "#9A6BFF",
  level: "#FFFFFF", // the line on the paint
  // A masterpiece: the frame, and a full mark.
  gold: "#FFC83D",
  goldEdge: "#E08A1E",
  goldLight: "#FFE58A",
  sealText: "#4A2A00",
  mark: "#8B5CF0", // a mark that is not full
  markTrack: "#2A2D52",
} as const;

/** Bonus games (specs/036-bonus-games): the wheel on the map and on its screen, the x2, the games' own marks. */
export const bonusColors = {
  locked: "#3A3D54", // darkMapColors.lockedStep
  lockedDark: "#282A3E",
  lockedLight: "#62667F",
  rim: "#FFD43B",
  rimEdge: "#E8901A",
  glow: "#FFC23A",
  slices: { check_bombs: "#F07A5F", find_blunder: "#4C93E6", famous_game: "#2EB8A6", opening: "#A57CFF" },
  icon: "#FFFFFF",
  tick: "#40BE6E", // won
  boost: "#7B5CE6", // the x2 on the map and on the result screen
  boostEdge: "#5238B8",
  boostText: "#FFD43B",
  bomb: "#23263F",
  bombShine: "#8A90B8",
  fuse: "#FFB02E",
  blast: "#FF8A2A", // a bomb going off
  blastCore: "#FFF3C4",
  blastEdge: "#FFD43B",
  life: "#FF7A7A",
  lifeLost: "#3A3D54",
  timer: "#6EE7A0",
  timerLow: "#FF7A7A",
  whiteSide: "#FFFFFF", // who played a famous game
  blackSide: "#23263F",
} as const;

/**
 * "Learn the Basics" (specs/038-learn-the-basics). section: its colour on the map, none of sectionPalettes', so the
 * sections after it keep theirs. The rest is drawn on the board and has to read over both squares of every
 * board theme: the gold squares a piece can go to, the red ones a king may not, the arrow, the stars, the
 * bishop's paint (a colour for each stroke).
 */
export const basicsColors = {
  section: { name: "sky", accent: "#38B6E3", accentDark: "#166A8C", bandEdge: "#0C455D" },
  lit: "rgba(255, 205, 41, 0.72)",
  litEdge: "rgba(255, 246, 216, 0.85)",
  target: "rgba(255, 200, 30, 0.86)",
  targetEdge: "#FFF6D8",
  danger: "rgba(224, 48, 63, 0.66)",
  dangerMark: "#FFFFFF",
  arrow: "#FF7A1A",
  arrowEdge: "#FFF8E8",
  /** The L of the jump just made. */
  trace: "#FFE27A",
  traceEdge: "#8A5A10",
  star: "#FFD43B",
  starEdge: "#D9820C",
  starShine: "#FFF6CF",
  paint: ["#FF6FB0", "#8B5CF0", "#1EC5DA"],
  /** The light a pawn becomes a queen in. */
  light: "#FFF3C4",
  lightGlow: "#FFC93A",
} as const;

/** The day streak screen (specs/024-day-streak-screen), after its mockup: fire on the dark wall. */
export const dayStreakColors = {
  eyebrow: "#C9A7FF", // "DAILY STREAK" and the weekday names
  line: "#8C6CF0",
  diamond: "#FFD43B",
  number: "#FFD43B", // the big count
  numberEdge: "#F2861C",
  days: "#FBF3E8", // "day streak!"
  glow: "#FF8A2A", // the warm light behind the knight
  spark: "#FFD43B",
  sparkViolet: "#A57CFF",
  drop: "#FF9A1F",
  week: "#2C2752", // the week's card
  weekRim: "#3A3468",
  done: "#FFD43B", // a day with a solve: a gold coin with an orange tick
  doneEdge: "#E8901A",
  tick: "#F2711C",
  todayRim: "#FFD43B", // today: a white coin with a flame in a gold ring
  todayFace: "#FFFFFF",
  flame: "#FF7A1A",
  empty: "#5A4C9E", // a day without one
} as const;

/**
 * Onboarding (specs/015-dark-screens): the shared dark wall and cards, with bright colour tiles and
 * badges. The shadow is the cards' dark edge.
 */
export const playColors = {
  wall: colors.background,
  card: colors.surface,
  well: colors.surfaceSunken, // sunken field inside the card
  ink: colors.text, // text
  inkSoft: colors.textMuted,
  shadow: colors.cardEdge,
  coral: "#F2625A", // titles, ribbon
  coralDark: "#D8473F",
  teal: "#1EC5DA", // badge, selected level
  lime: "#A8DA2C",
  purple: "#B07CD6",
  disabled: colors.disabled,
  onColor: "#FFFFFF",
  cream: "#FAEBDA", // the welcome screen's line, the logo's "Chess"
  // The main button, taken from the level mockup: yellow on a deep orange edge, near-black text.
  button: "#FED23B",
  buttonEdge: "#FA8E01",
  onButton: "#151733",
} as const;

/** The level screen (onboarding step 2), measured from its mockup. */
export const levelColors = {
  wall: "#121430",
  title: "#FCECDC", // titles in cream
  highlight: "#FCD038", // "level?" and the selected card's frame and tick
  lavender: "#B894F8", // the subtitle, Elo ranges and descriptions
  card: "#2F2D54",
  cardRim: "#3C3766",
  cardEdge: "#35305E",
  selected: "#51358D",
  selectedRim: "#F8CF3B",
  selectedEdge: "#F0A814",
  radio: "#C0A2FA",
  tick: "#1F1D3A",
} as const;

/** Rounded Google fonts of every screen: Lilita One for headings and buttons, Fredoka for text. */
export const playFonts = {
  heading: "LilitaOne_400Regular",
  body: "Fredoka_500Medium",
  bodyBold: "Fredoka_600SemiBold",
  display: "Fredoka_700Bold", // the level screen's title and card titles
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 6, md: 10, lg: 16, xl: 22, pill: 999 } as const;

export const typography = {
  hero: { fontFamily: playFonts.heading, fontSize: 36, lineHeight: 42, color: colors.text },
  title: { fontFamily: playFonts.heading, fontSize: 26, lineHeight: 32, color: colors.text },
  subtitle: { fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: colors.accent },
  body: { fontFamily: playFonts.body, fontSize: 16, lineHeight: 22, color: colors.text },
  caption: { fontFamily: playFonts.body, fontSize: 14, lineHeight: 19, color: colors.textMuted },
  label: { fontFamily: playFonts.bodyBold, fontSize: 13, lineHeight: 16, letterSpacing: 1.4, color: colors.accent, textTransform: "uppercase" },
  button: { fontFamily: playFonts.heading, fontSize: 21 },
} satisfies Record<string, TextStyle>;

export const theme = { colors, mapColors, darkMapColors, sectionPalettes, guessChipColors, tabBarColors, boardThemes, boardColors, puzzleColors, playColors, levelColors, playFonts, spacing, radius, typography };
