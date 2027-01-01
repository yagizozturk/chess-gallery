import type { LucideIcon } from "lucide-react-native";
import ChessBishop from "lucide-react-native/icons/chess-bishop";
import ChessKing from "lucide-react-native/icons/chess-king";
import ChessKnight from "lucide-react-native/icons/chess-knight";
import ChessPawn from "lucide-react-native/icons/chess-pawn";
import ChessQueen from "lucide-react-native/icons/chess-queen";
import ChessRook from "lucide-react-native/icons/chess-rook";

import type { LessonPiece } from "@/features/basics/lessons";

/** The chess piece a lesson is about, on its step of the map and under its board. */
export const PIECE_ICONS: Record<LessonPiece, LucideIcon> = {
  rook: ChessRook,
  bishop: ChessBishop,
  queen: ChessQueen,
  knight: ChessKnight,
  pawn: ChessPawn,
  king: ChessKing,
};
