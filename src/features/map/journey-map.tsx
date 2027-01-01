import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, type FlatList, Modal, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  FadeOutDown,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import type { GuessResult, Journey, JourneySection, SectionChapter, SectionWheel } from "@/api/types";
import { Chunky } from "@/components/chunky";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { useToast } from "@/components/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { SaveAccountReminder } from "@/features/auth/save-account-reminder";
import { BASICS_SECTION_ID, isBasics } from "@/features/basics/basics-section";
import { findLesson } from "@/features/basics/lessons";
import { PIECE_ICONS } from "@/features/basics/piece-icon";
import { useSkipBasics } from "@/features/basics/use-skip-basics";
import { BoostChip } from "@/features/bonus/boost-chip";
import { WheelNode } from "@/features/bonus/wheel-node";
import { CARD_SPACE, COMPACT_HEIGHT, dragBegan, letGo, scrolled, WIDE_HEIGHT } from "@/features/map/card-rules";
import { decorationUrl } from "@/features/map/decoration-url";
import { decorationsByBend } from "@/features/map/decorations";
import { figureBox, figureDecorations, figureMax, figuresByBend, sectionFigurePool, skiesByBend, wallAroundFigure } from "@/features/map/figures";
import { riveFigureDecorations } from "@/features/map/rive-figures";
import { FinalPainting, finalPaintingSize } from "@/features/map/final-painting";
import { GateArt } from "@/features/map/gate-art";
import { glideDuration } from "@/features/map/glide";
import { GuessModal } from "@/features/map/guess-modal";
import { announcesGuess } from "@/features/map/guess-notice";
import { MapBackdrop } from "@/features/map/map-backdrop";
import {
  buildMapRows,
  cardSectionAt,
  currentChapterId,
  focusOffset,
  type MapRow,
  rowIndexAt,
  sectionAt,
  sidePlaces,
  STEP_SIZE,
  stepCenterX,
  stepDirection,
  stepState,
  type StepRow,
  type StepState,
  WHEEL_SIZE,
  type WheelRow,
} from "@/features/map/map-rows";
import { PaintingViewer } from "@/features/map/painting-viewer";
import { pathButtonHeight } from "@/features/map/path-button";
import { SectionCard } from "@/features/map/section-card";
import { SectionDivider } from "@/features/map/section-divider";
import { sectionPlace } from "@/features/map/section-theme";
import { SideDecoration } from "@/features/map/side-decoration";
import { takeStepFocus } from "@/features/map/step-focus";
import { type StepEntrance, StepNode } from "@/features/map/step-node";
import { OfflineBanner } from "@/features/offline/offline-banner";
import { requireOnline } from "@/features/offline/require-online";
import { PopupCard, StepPopup } from "@/features/map/step-popup";
import { placePopup, type PopupAnchor } from "@/features/map/step-popup-place";
import { tileSeen } from "@/features/map/tile-seen";
import { TOP_BAR_HEIGHT, TopBar } from "@/features/map/top-bar";
import { useCardCollapse } from "@/features/map/use-card-collapse";
import { takePendingReveal, usePendingReveal } from "@/features/puzzle/pending-reveal";
import { dropReviewRequest, requestReview, useReviewPrompt } from "@/features/review/review";
import type { ShareMoment } from "@/features/share/use-share-painting";
import { TitleCelebration } from "@/features/titles/title-celebration";
import { placeAt } from "@/features/titles/title-rules";
import { titleSeen, useTitleDue } from "@/features/titles/title-seen";
import { useOnline } from "@/lib/network";
import { darkMapColors, spacing } from "@/theme";

/** Where on the screen the map puts the step it scrolls to, as a share of the height under the wide card. */
const FOCUS_AT = 0.5;
/** Back from a solve: the solved step is ticked once the puzzle screen has slid away… */
const WAIT_MS = 450;
/** …and the next step lights up this long after. */
const TICK_TO_GLOW_MS = 700;
/** Back from a solve, the next step is brought to the middle unless it is this close (points) already. */
const CENTER_SLACK = 24;
/** The square button that glides back to the step to play. */
const RETURN_SIZE = 58;
/** Under the first section. The tab bar sits below the list, not over it. */
const LIST_BOTTOM = spacing.xxl;
/** What the small section card uncovers at the top of the map. */
const UNCOVERED = WIDE_HEIGHT - COMPACT_HEIGHT;

/** A panel opened for a section. The id stays while the panel fades out. */
type SectionPanel = { sectionId: string | null; open: boolean };
const CLOSED: SectionPanel = { sectionId: null, open: false };
/**
 * The viewer, opened by a tap or (unveiling, coins) by the moment the painting is won. moment: it was
 * won just now (a right guess, the last step): Share in the viewer, a review request once it closes.
 */
type ViewerPanel = SectionPanel & { unveiling: boolean; coins: number; moment: ShareMoment | null };
/** The popup of a playable step: what it shows, and where. */
type StepPopupState = {
  chapterId: string;
  sectionId: string;
  sectionIndex: number;
  number: number;
  total: number;
  anchor: PopupAnchor;
  side: "below" | "above";
  /** Opened by the map itself: the first real puzzle, after the lessons (specs/038-learn-the-basics). */
  invite: boolean;
};

type JourneyMapProps = {
  journey: Journey;
  /** When the journey came from the server, by this phone's clock: the x2 counts down from there. */
  fetchedAt: number;
  onUrlExpired: () => void;
  /** Offline solves wait for the sync (specs/030-offline-play): the bar's numbers are not final. */
  pendingSync?: boolean;
};

/**
 * The whole journey as one list on a dark wall, climbed from the bottom: each section from its gate up
 * to its painting, the next section above it. The card over its top follows the section in the middle.
 */
export function JourneyMap({ journey, fetchedAt, onUrlExpired, pendingSync = false }: JourneyMapProps) {
  const { t } = useTranslation();
  const online = useOnline();
  const toast = useToast();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width, height: windowHeight } = useWindowDimensions();
  const listRef = useAnimatedRef<FlatList<MapRow>>();
  const pending = usePendingReveal();

  const { sections } = journey;

  // The title over the map (specs/035-title-bar). One reached by a guess or a sync has its celebration here,
  // once the map is calm; one reached by a solve had it after the result.
  const auth = useAuth();
  const userId = auth.status === "signed-in" ? auth.session.user.id : null;
  const rules = journey.brush_rules;
  const total = journey.player.coins;
  const title = useMemo(() => (rules ? placeAt(total, rules) : null), [rules, total]);
  useEffect(() => {
    if (userId && title) titleSeen.note(userId, title);
  }, [userId, title]);
  const titleDue = useTitleDue(userId, title);
  const rows = useMemo(() => buildMapRows(sections, width), [sections, width]);
  const currentId = currentChapterId(journey);
  const figurePool = useMemo(() => figureDecorations(journey.figures, decorationUrl), [journey.figures]);
  const skyPool = useMemo(() => figureDecorations(journey.skies, decorationUrl, true), [journey.skies]);
  const riveFigurePool = useMemo(() => riveFigureDecorations(), []);
  const currentRow = rows.find((row): row is StepRow => row.type === "step" && row.key === currentId);

  // The list reaches up under the section card (specs/039-collapsing-section-card), with CARD_SPACE free above
  // its first row whatever the card's size. Everything below counts in the part under the wide card: there
  // a row stands at its offset less the scroll position, as in a list without that space.
  const [viewportHeight, setViewportHeight] = useState(0);
  // Before the list is measured (the very first scroll position): the window less the bars around it.
  const visibleHeight =
    (viewportHeight > 0 ? viewportHeight : windowHeight - insets.top - TOP_BAR_HEIGHT - TAB_BAR_HEIGHT - insets.bottom) - CARD_SPACE;

  // Open on the step to play, near the middle, without a visible scroll. With nothing left to play, on
  // the first step of the section the server points to.
  const [first] = useState(() => {
    const target =
      currentRow ?? rows.find((row) => row.key === sections.find((s) => s.section_id === journey.focus_section_id)?.chapters[0]?.chapter_id);
    if (!target) return { row: 0, offset: 0 };
    // Exactly there, not at the top of the row it falls in: the rows of a section's start are tall, and
    // the card would name the next section over a final step left low on the screen.
    const offset = focusOffset(rows, target, visibleHeight, FOCUS_AT, LIST_BOTTOM);
    // Drawn from the top of the list on, under the card too.
    return { row: rowIndexAt(rows, offset - CARD_SPACE), offset };
  });

  // The scroll position, for the wall (UI thread) and for decisions in JS.
  const scrollOffset = useSharedValue(first.offset);
  const scrollY = useRef(first.offset);
  const [cardSectionId, setCardSectionId] = useState(() => sections[sectionAt(rows, scrollY.current, visibleHeight)]!.section_id);
  const shownSection = useRef(cardSectionId);
  const collapse = useCardCollapse();
  const { scroll: cardScroll, progress: cardProgress, expand: expandCard, release: releaseCard } = collapse;
  const cardCompact = useRef(false);
  const [direction, setDirection] = useState<"up" | "down" | null>(null);
  const shownDirection = useRef(direction);
  const [guess, setGuess] = useState<SectionPanel>(CLOSED);
  const [viewer, setViewer] = useState<ViewerPanel>({ ...CLOSED, unveiling: false, coins: 0, moment: null });
  /** The viewer to open once the guess modal is gone. */
  const [nextViewer, setNextViewer] = useState<ViewerPanel | null>(null);
  const [popup, setPopup] = useState<StepPopupState | null>(null);
  /**
   * Back from a solve: the solved step is ticked (tick), then the next one lights up (glow). Until it
   * starts (the map shown again, the new tile in the data, the puzzle screen gone: wait) both keep the
   * look they had: the solved step gold, the next one grey.
   */
  const [stepAnim, setStepAnim] = useState<{ solvedId: string; nextId: string | null; phase: "wait" | "tick" | "glow" } | null>(null);

  const followScroll = useCallback(() => {
    // Runs for every scroll event: React hears of it only when something changes.
    const shown = sections.findIndex((section) => section.section_id === shownSection.current);
    const index = shown < 0 ? sectionAt(rows, scrollY.current, visibleHeight) : cardSectionAt(rows, shown, scrollY.current, visibleHeight);
    const id = sections[index]!.section_id;
    if (id !== shownSection.current) {
      shownSection.current = id;
      setCardSectionId(id);
    }
    if (viewportHeight > 0) {
      const more = cardCompact.current ? UNCOVERED : 0;
      const next = currentRow ? stepDirection(currentRow, scrollY.current - more, visibleHeight + more) : null;
      if (next !== shownDirection.current) {
        shownDirection.current = next;
        setDirection(next);
      }
    }
  }, [sections, rows, currentRow, viewportHeight, visibleHeight]);

  const onScrolled = useCallback(
    (y: number) => {
      scrollY.current = y;
      followScroll();
    },
    [followScroll],
  );
  // A glide to a step: the list is moved frame by frame on the UI thread, from `glideFrom` to `glideTo`
  // as `glide` runs from 0 to 1. A finger on the list stops it.
  const glide = useSharedValue(1);
  const glideFrom = useSharedValue(0);
  const glideTo = useSharedValue(0);
  useAnimatedReaction(
    () => glide.value,
    (progress, previous) => {
      if (previous === null || progress === previous) return;
      scrollTo(listRef, 0, glideFrom.value + (glideTo.value - glideFrom.value) * progress, false);
    },
  );

  const scrollHandler = useAnimatedScrollHandler(
    {
      onScroll: (event) => {
        scrollOffset.value = event.contentOffset.y;
        cardScroll.value = scrolled(cardScroll.value, event.contentOffset.y);
        scheduleOnRN(onScrolled, event.contentOffset.y);
      },
      onBeginDrag: (event) => {
        cancelAnimation(glide);
        cardScroll.value = dragBegan(cardScroll.value, event.contentOffset.y);
      },
      onEndDrag: (event) => {
        // Let go standing still: no throw follows.
        if (!event.velocity?.y) cardScroll.value = letGo(cardScroll.value);
      },
      onMomentumEnd: () => {
        cardScroll.value = letGo(cardScroll.value);
      },
    },
    [onScrolled],
  );

  const onCardSize = useCallback(
    (compact: boolean) => {
      cardCompact.current = compact;
      followScroll();
    },
    [followScroll],
  );
  useAnimatedReaction(
    () => cardScroll.value.compact,
    (compact, before) => {
      if (before !== null && compact !== before) scheduleOnRN(onCardSize, compact);
    },
    [onCardSize],
  );
  // The map in front (again): the wide card.
  useEffect(() => {
    if (focused) expandCard();
  }, [focused, expandCard]);
  // What hangs under the card goes up with it.
  const underCard = useAnimatedStyle(() => ({ transform: [{ translateY: -UNCOVERED * cardProgress.value }] }));
  useEffect(() => {
    if (userId) tileSeen.start(userId, sections);
  }, [userId, sections]);

  // The step to play can move without a scroll (a solve, a guess).
  useEffect(followScroll, [followScroll]);

  const reduceMotion = useReducedMotion();
  /** Glides the list to a scroll position at a moderate pace (glide.ts); at once with Reduce Motion on. */
  const glideToOffset = useCallback(
    (offset: number) => {
      releaseCard();
      if (reduceMotion) {
        listRef.current?.scrollToOffset({ offset, animated: false });
        return;
      }
      cancelAnimation(glide);
      glideFrom.value = scrollOffset.value;
      glideTo.value = offset;
      glide.value = 0;
      glide.value = withTiming(1, { duration: glideDuration(offset - scrollOffset.value), easing: Easing.inOut(Easing.cubic) });
    },
    [reduceMotion, listRef, glide, glideFrom, glideTo, scrollOffset, releaseCard],
  );
  /** Where the list stands with a row in the middle of the screen (as near as its ends allow). */
  const rowOffset = useCallback((row: MapRow) => focusOffset(rows, row, visibleHeight, FOCUS_AT, LIST_BOTTOM), [rows, visibleHeight]);
  /** Brings a row to the middle of the screen. */
  const scrollToRow = useCallback((row: MapRow) => glideToOffset(rowOffset(row)), [glideToOffset, rowOffset]);

  // The popup closes when the map is left (the puzzle opens over it) and with Android's back.
  useEffect(() => {
    if (!focused) setPopup(null);
  }, [focused]);
  useEffect(() => {
    if (!popup) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setPopup(null);
      return true;
    });
    return () => subscription.remove();
  }, [popup]);

  // Sent here by another screen (the gallery) to carry on: bring the step to play into view.
  useEffect(() => {
    if (focused && takeStepFocus() && currentRow) scrollToRow(currentRow);
  }, [focused, currentRow, scrollToRow]);

  const announceGuess = useCallback(() => toast.show({ title: t("section.newGuess"), tone: "gold" }), [toast, t]);

  /**
   * The step a solve in this section made playable: its next step, or, the section done, the step the map
   * now points to. Not that one after a guessed painting's last step: the map had already moved on.
   */
  const playableAfter = useCallback(
    (section: JourneySection | undefined) => (section ? (section.next_chapter_id ?? (section.guessed_correctly ? null : currentId)) : null),
    [currentId],
  );

  // Back from a solved puzzle: once the new tile is in the data, the next step glides to the middle of
  // the screen (unless it is about there already: one left near an edge or off screen would light up
  // out of sight), and at the 4th open tile the guess is announced. The tile's cloth already lifted in
  // the solved popup.
  useEffect(() => {
    if (!pending || !focused) return;
    const section = sections.find((s) => s.section_id === pending.sectionId);
    if (section && !section.tiles.some((tile) => tile.tile_index === pending.tileIndex)) return;
    const taken = takePendingReveal();
    if (!taken || !section) return;
    setStepAnim(reduceMotion ? null : { solvedId: taken.chapterId, nextId: playableAfter(section), phase: "wait" });
    // The final step: the whole painting opens full screen, its covers lifting there unless the
    // painting was guessed (and so uncovered) before. Its last tile already opened in the popup.
    if (section.tiles_open >= section.total_tiles) {
      setViewer({
        sectionId: section.section_id,
        open: true,
        unveiling: !section.guessed_correctly,
        coins: 0,
        moment: { kind: "complete", tilesOpen: section.total_tiles },
      });
      return;
    }
    if (announcesGuess(section)) announceGuess();
    const next = rows.find((row) => row.key === section.next_chapter_id);
    if (!next) return;
    const offset = rowOffset(next);
    if (Math.abs(offset - scrollY.current) > CENTER_SLACK) glideToOffset(offset);
  }, [pending, focused, sections, rows, rowOffset, glideToOffset, announceGuess, reduceMotion, playableAfter]);

  // The tick once the puzzle screen has slid away, the next step's light once the tick is done; the map
  // left, the animation is over.
  useEffect(() => {
    if (!stepAnim) return;
    if (!focused) {
      setStepAnim(null);
      return;
    }
    if (stepAnim.phase === "glow") return;
    const [after, next] = stepAnim.phase === "wait" ? [WAIT_MS, "tick" as const] : [TICK_TO_GLOW_MS, "glow" as const];
    const timeout = setTimeout(() => setStepAnim((anim) => anim && { ...anim, phase: next }), after);
    return () => clearTimeout(timeout);
  }, [stepAnim, focused]);

  const openPainting = (sectionId: string) => setViewer({ sectionId, open: true, unveiling: false, coins: 0, moment: null });

  // "Learn the Basics" (specs/038-learn-the-basics): while it goes on, every other section waits behind it.
  const lessonsFirst = sections.some((section) => isBasics(section) && section.status !== "completed");
  const skipBasics = useSkipBasics();

  /**
   * Where a step's button stands in its row, and where its popup points. The final step's stands in front
   * of its painting's lower left corner.
   */
  const buttonPlace = (row: StepRow) => {
    const frame = row.slot === 0 ? finalPaintingSize(sections[row.sectionIndex]!) : null;
    const middle = stepCenterX(row.slot, row.points, width);
    const x = frame ? middle - frame.width / 2 + 4 : middle;
    const y = frame ? row.centerY + frame.height / 2 - 6 : row.centerY;
    const height = pathButtonHeight(STEP_SIZE);
    const top = y - height / 2;
    return { left: x - STEP_SIZE / 2, top, anchor: { x, top: row.offset + top, bottom: row.offset + top + height } };
  };

  /**
   * Opens a step's popup, under it if it fits, else over it; the list glides to make room for it. from: where
   * the list stands then, if not where it is.
   */
  const openPopup = (row: StepRow, { from = scrollY.current, invite = false } = {}) => {
    const section = sections[row.sectionIndex]!;
    const { anchor } = buttonPlace(row);
    const { side, scrollTo: room } = placePopup(anchor, from, visibleHeight);
    const offset = room ?? from;
    if (offset !== scrollY.current) glideToOffset(offset);
    setPopup({
      chapterId: section.chapters[row.stepIndex]!.chapter_id,
      sectionId: section.section_id,
      sectionIndex: row.sectionIndex,
      number: row.stepIndex + 1,
      total: section.chapters.length,
      anchor,
      side,
      invite,
    });
  };

  /** A playable step opens its popup, whose Start opens the puzzle. A lesson can be played again. */
  const onStepPress = (section: JourneySection, row: StepRow, state: StepState) => {
    if (state === "current" || state === "open" || (state === "completed" && isBasics(section))) {
      openPopup(row);
    } else if (section.status === "locked") {
      toast.show({ title: t("map.lockedTitle"), message: t(lessonsFirst ? "basics.locked" : "map.lockedMessage"), tone: "info" });
    } else {
      toast.show({ title: t(state === "completed" ? "section.completedStep" : "section.lockedStep"), tone: "info" });
    }
  };

  /** A wheel (specs/036-bonus-games): online only, once its step is solved. */
  const onWheelPress = (wheel: SectionWheel) => {
    if (!online) toast.show({ title: t("offline.needed"), message: t("bonus.offline"), tone: "info" });
    else if (wheel.status === "locked") toast.show({ title: t("bonus.lockedTitle"), message: t("bonus.lockedMessage", { n: wheel.after_step }), tone: "info" });
    else router.push({ pathname: "/bonus/[wheelId]", params: { wheelId: wheel.wheel_id } });
  };

  const startStep = () => {
    if (!popup) return;
    setPopup(null);
    if (popup.sectionId === BASICS_SECTION_ID) router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: popup.chapterId } });
    else router.push({ pathname: "/puzzle/[chapterId]", params: { chapterId: popup.chapterId, sectionId: popup.sectionId } });
  };

  const onGuessClosed = (result: GuessResult | null) => {
    setGuess((panel) => ({ ...panel, open: false }));
    if (!result?.is_correct || !guess.sectionId) return;
    // Guessing opens no tile: the ones open now are the ones the painting was named from.
    const tilesOpen = sections.find((section) => section.section_id === guess.sectionId)?.tiles_open ?? 0;
    const next: ViewerPanel = {
      sectionId: guess.sectionId,
      open: true,
      unveiling: true,
      coins: result.coins,
      moment: { kind: "guess", tilesOpen },
    };
    // iOS cannot present a modal while another one is leaving: onDismissed opens it there.
    if (Platform.OS === "ios") setNextViewer(next);
    else setViewer(next);
  };

  const onGuessDismissed = () => {
    if (!nextViewer) return;
    setViewer(nextViewer);
    setNextViewer(null);
  };

  const onViewerClosed = () => {
    setViewer((panel) => ({ ...panel, open: false, coins: 0, moment: null }));
    // Held back until now: a toast would be under the viewer.
    if (viewer.coins > 0) toast.show({ title: t("common.coins", { count: viewer.coins }), tone: "gold" });
    if (!viewer.moment) return;
    // The lessons are over: the first real step comes to the middle, its popup open.
    if (viewer.sectionId === BASICS_SECTION_ID) {
      if (currentRow) openPopup(currentRow, { from: rowOffset(currentRow), invite: true });
      return;
    }
    // A painting just won: a good moment to ask for a review, once the map is calm (specs/029).
    requestReview();
  };

  /** The state a step shows, which lags behind the data while the player is coming back from a solve. */
  const pendingNextId = pending ? playableAfter(sections.find((section) => section.section_id === pending.sectionId)) : null;
  const stepLook = (chapter: SectionChapter, state: StepState): StepState => {
    const id = chapter.chapter_id;
    if (pending) {
      if (id === pending.chapterId && chapter.completed) return "current";
      if (id === pendingNextId && id !== pending.chapterId) return "locked";
      return state;
    }
    if (stepAnim?.phase === "wait" && id === stepAnim.solvedId) return "current";
    if (stepAnim && stepAnim.phase !== "glow" && id === stepAnim.nextId) return "locked";
    return state;
  };
  const stepEntrance = (id: string): StepEntrance | undefined => {
    if (pending || !stepAnim || stepAnim.phase === "wait") return undefined;
    if (id === stepAnim.solvedId) return "tick";
    return id === stepAnim.nextId && stepAnim.phase === "glow" ? "glow" : undefined;
  };

  /** A step's button; the final step's painting, with its button in front of it. */
  const renderStep = (row: StepRow) => {
    const section = sections[row.sectionIndex]!;
    const chapter = section.chapters[row.stepIndex]!;
    const state = stepLook(chapter, stepState(chapter, section, currentId));
    const final = row.slot === 0;
    const place = buttonPlace(row);
    const piece = isBasics(section) ? findLesson(chapter.chapter_id)?.lesson.piece : undefined;
    const label = piece
      ? t("basics.placeA11y", { piece: t(`basics.pieces.${piece}`), n: chapter.order_index, total: section.chapters.length })
      : final
        ? t("section.finalReveal")
        : undefined;
    const button = (
      <View style={[styles.place, { left: place.left, top: place.top }]}>
        <StepNode
          number={chapter.order_index}
          type={chapter.type}
          state={state}
          theme={sectionPlace(sections, row.sectionIndex).theme}
          label={label}
          piece={piece && PIECE_ICONS[piece]}
          entrance={stepEntrance(chapter.chapter_id)}
          onPress={() => onStepPress(section, row, stepState(chapter, section, currentId))}
        />
      </View>
    );
    if (!final) return button;

    const frame = finalPaintingSize(section);
    const x = stepCenterX(row.slot, row.points, width);
    return (
      <>
        <View style={[styles.place, { left: x - frame.width / 2, top: row.centerY - frame.height / 2 }]}>
          <FinalPainting section={section} onPress={() => openPainting(section.section_id)} onUrlExpired={onUrlExpired} />
        </View>
        {state === "current" || state === "open" ? button : null}
      </>
    );
  };

  const renderWheel = (row: WheelRow) => {
    const x = stepCenterX(row.slot, row.points, width);
    return (
      <View style={[styles.place, { left: x - WHEEL_SIZE / 2, top: row.centerY - WHEEL_SIZE / 2 }]}>
        <WheelNode wheel={row.wheel} online={online} onPress={() => onWheelPress(row.wheel)} />
      </View>
    );
  };

  /** A point of the route, a step or a wheel, with what stands beside it. */
  const renderPoint = (row: StepRow | WheelRow) => {
    const section = sections[row.sectionIndex]!;
    const places = sidePlaces(row.points, width);
    const decorations = decorationsByBend(section.decorations, places.length, decorationUrl);
    // The figures fill the hollows the decorations leave empty, up to FIGURE_SHARE of them; the Rive
    // figures only in a section the player has reached.
    const pool = sectionFigurePool(section.status, figurePool, riveFigurePool, reduceMotion);
    const figures = figuresByBend(section.section_id, places, decorations, pool);
    // Every hollow left gets a sky motif: no bare wall.
    const skies = skiesByBend(section.section_id, places, decorations, figures, skyPool);
    return (
      <View style={{ height: row.height }}>
        {/* Under the steps: the wall wiped around a figure must not hide a button. */}
        {places.map((place, bend) => {
          const decoration = decorations[bend] ?? figures[bend] ?? skies[bend];
          if (!decoration) return null;
          if (!decoration.figure) return place.slot === row.slot ? <SideDecoration key={bend} decoration={decoration} place={place} /> : null;
          const box = figureBox(row.points, width, bend, decoration.aspect, decoration.shape, figureMax(decoration));
          if (box?.slot !== row.slot) return null;
          return (
            <Fragment key={bend}>
              {wallAroundFigure(box, row.offset, width, decoration.shape).map((piece, i) => (
                <View
                  key={i}
                  pointerEvents="none"
                  style={[styles.wipe, { left: piece.left - 1, top: piece.top - 1, width: piece.width + 2, height: piece.height + 2 }]}
                />
              ))}
              <SideDecoration decoration={decoration} place={box} />
            </Fragment>
          );
        })}
        {row.type === "step" ? renderStep(row) : renderWheel(row)}
      </View>
    );
  };

  const renderRow = ({ item: row }: { item: MapRow }) => {
    if (row.type === "step" || row.type === "wheel") return renderPoint(row);
    const section = sections[row.sectionIndex]!;
    if (row.type === "divider") {
      const { number, theme } = sectionPlace(sections, row.sectionIndex);
      return (
        <SectionDivider
          label={number === null ? t("basics.lessons", { count: section.chapters.length }) : t("map.sectionN", { n: number })}
          name={number === null ? t("basics.title") : section.name}
          theme={theme}
          height={row.height}
        />
      );
    }
    const gate = section.gate;
    if (gate) return <GateArt gate={gate} uri={decorationUrl(gate.path)} width={width} height={row.height} />;
    return <View style={{ height: row.height }} />;
  };

  const renderPopup = ({ chapterId, sectionId, sectionIndex, number, total: steps, anchor, side, invite }: StepPopupState) => {
    const place = {
      theme: sectionPlace(sections, sectionIndex).theme,
      anchor,
      side,
      scrollY: scrollOffset,
      inset: CARD_SPACE,
      onStart: startStep,
      onClose: () => setPopup(null),
    };
    const lesson = sectionId === BASICS_SECTION_ID ? findLesson(chapterId)?.lesson : undefined;
    if (lesson) {
      const played = sections[sectionIndex]?.chapters[number - 1]?.completed;
      return (
        <PopupCard
          key={chapterId}
          title={t(`basics.pieces.${lesson.piece}`)}
          line={t("basics.lessonOf", { n: number, total: steps })}
          start={t(played ? "basics.playAgain" : "map.popup.start")}
          {...place}
        />
      );
    }
    const words = { title: t("basics.finished.title"), line: t("basics.finished.line"), start: t("basics.finished.start") };
    return <StepPopup key={chapterId} chapterId={chapterId} number={number} total={steps} words={invite ? words : undefined} {...place} />;
  };

  // Gone from the list (the lessons skipped): the section now in the middle takes its place at the next look.
  const cardIndex = Math.max(0, sections.findIndex((section) => section.section_id === cardSectionId));
  const cardSection = sections[cardIndex]!;
  const cardPlace = sectionPlace(sections, cardIndex);
  // A painting won by its last step has its name first in the viewer.
  const cardUnveiling =
    pending?.sectionId === cardSection.section_id || (viewer.open && viewer.unveiling && viewer.sectionId === cardSection.section_id);
  const viewerIndex = sections.findIndex((section) => section.section_id === viewer.sectionId);
  const viewerPlace = sectionPlace(sections, viewerIndex);
  const guessIndex = sections.findIndex((section) => section.section_id === guess.sectionId);
  const guessSection = sections[guessIndex];
  const guessNumber = sectionPlace(sections, guessIndex).number;
  // The guest's "save your collection" waits until nothing is over the map (after the won painting's viewer).
  const clear = focused && !pending && !viewer.open && !guess.open && !nextViewer && !popup;
  // A new title comes first.
  const calm = clear && !titleDue;
  // Linking an account needs the connection (specs/030-offline-play).
  const reminderReady = calm && online;
  const completedPaintings = sections.filter((section) => section.status === "completed" && !isBasics(section)).length;
  useReviewPrompt(calm, completedPaintings);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {focused ? <StatusBar style="light" /> : null}
      <TopBar
        coins={total}
        cleanStreak={journey.player.clean_streak}
        pending={pendingSync}
      />
      <View style={styles.map}>
        <View style={styles.list}>
          <MapBackdrop scrollY={scrollOffset} inset={CARD_SPACE} />
          <Animated.FlatList
            ref={listRef}
            data={rows}
            renderItem={renderRow}
            keyExtractor={(row) => row.key}
            getItemLayout={(_, index) => ({ index, length: rows[index]!.height, offset: CARD_SPACE + rows[index]!.offset })}
            initialScrollIndex={first.row}
            contentOffset={{ x: 0, y: first.offset }}
            initialNumToRender={12}
            windowSize={7}
            // Knights, dots and decorations reach out of their rows: clipped rows (Android's default) would
            // make them pop in.
            removeClippedSubviews={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
            ListFooterComponent={<View style={{ height: LIST_BOTTOM }} />}
            onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
            scrollEventThrottle={16}
            onScroll={scrollHandler}
          />
          <Animated.View pointerEvents="none" style={[styles.offlineBanner, underCard]}>
            <OfflineBanner />
          </Animated.View>
          {/* Offline solves are not doubled. */}
          {online ? (
            <Animated.View pointerEvents="none" style={[styles.boost, underCard]}>
              <BoostChip boost={journey.boost} fetchedAt={fetchedAt} />
            </Animated.View>
          ) : null}
          {popup ? renderPopup(popup) : null}
        </View>
        {/* Over the list, not above it: its size never moves the map. */}
        <SectionCard
          section={cardSection}
          number={cardPlace.number}
          theme={cardPlace.theme}
          collapse={collapse}
          userId={userId}
          calm={focused && !pending && !viewer.open && !guess.open && !nextViewer && !titleDue}
          holdReveal={
            (guess.open && guess.sectionId === cardSection.section_id) ||
            nextViewer?.sectionId === cardSection.section_id ||
            (cardUnveiling && !cardSection.guessed_correctly)
          }
          onSkip={lessonsFirst && isBasics(cardSection) ? skipBasics : undefined}
          // The guess is checked on the server: offline, a gentle "Internet needed" (specs/030-offline-play).
          onGuess={() => requireOnline(toast, t) && setGuess({ sectionId: cardSection.section_id, open: true })}
          onGuessWaiting={() => toast.show({ title: t("section.guessNeedsTile"), tone: "info" })}
          onOpenPainting={() => openPainting(cardSection.section_id)}
          onUrlExpired={onUrlExpired}
        />
      </View>

      {/* The step to play is off screen: a button at the bottom right glides back to it, its arrow pointing the way. */}
      {currentRow && direction ? (
        <Animated.View
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(160)}
          pointerEvents="box-none"
          style={styles.returnHost}
        >
          <Chunky
            color={darkMapColors.button}
            edgeColor={darkMapColors.buttonEdge}
            depth={5}
            radius={18}
            onPress={() => scrollToRow(currentRow)}
            accessibilityRole="button"
            accessibilityLabel={t("map.returnToStep")}
            faceStyle={styles.returnFace}
          >
            <SymbolView
              name={direction === "up" ? { ios: "arrow.up", android: "arrow_upward" } : { ios: "arrow.down", android: "arrow_downward" }}
              size={28}
              weight="bold"
              tintColor={darkMapColors.buttonIcon}
            />
          </Chunky>
        </Animated.View>
      ) : null}

      {guessSection && guessNumber !== null ? (
        <GuessModal
          section={guessSection}
          number={guessNumber}
          visible={guess.open}
          onClose={onGuessClosed}
          onDismissed={onGuessDismissed}
        />
      ) : null}
      <PaintingViewer
        section={sections[viewerIndex]}
        number={viewerPlace.number}
        theme={viewerPlace.theme}
        visible={viewer.open}
        unveiling={viewer.unveiling}
        moment={viewer.moment}
        // Sharing needs the connection.
        canShare={online}
        onClose={onViewerClosed}
        onUrlExpired={onUrlExpired}
      />
      {title && userId ? (
        <Modal
          visible={clear && titleDue && !stepAnim}
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => titleSeen.celebrated(userId, title)}
        >
          <TitleCelebration place={title} onContinue={() => titleSeen.celebrated(userId, title)} />
        </Modal>
      ) : null}
      <SaveAccountReminder ready={reminderReady} completedPaintings={completedPaintings} onShow={dropReviewRequest} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: darkMapColors.background },
  map: { flex: 1 },
  list: { flex: 1, overflow: "hidden" },
  content: { paddingTop: CARD_SPACE },
  offlineBanner: { position: "absolute", top: CARD_SPACE + spacing.sm, left: 0, right: 0, alignItems: "center" },
  boost: { position: "absolute", top: CARD_SPACE + spacing.sm, right: spacing.lg },
  place: { position: "absolute" },
  wipe: { position: "absolute", backgroundColor: darkMapColors.background },
  returnHost: { position: "absolute", right: spacing.lg, bottom: spacing.lg },
  returnFace: { width: RETURN_SIZE, height: RETURN_SIZE, alignItems: "center", justifyContent: "center" },
});
