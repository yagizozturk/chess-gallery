import type { Color, PieceSymbol } from "chess.js";
import type { ImageSource } from "expo-image";

// =================================================================================================
// The piece sets (Settings → Board → Pieces): assets/pieces/<id>/{w|b}{k|q|r|b|n|p}.png, 150 px square.
// Each image is the whole square, the piece standing on the same line in every one, so it is drawn at the
// square's size and never moved. Metro needs every require spelled out.
// =================================================================================================

export type PieceImages = Record<Color, Record<PieceSymbol, ImageSource>>;

/** The first one is the default: the set the board had before there was a choice. */
export const pieceSets = [
  {
    id: "raphael",
    images: {
      w: {
        k: require("../../../../assets/pieces/raphael/wk.png"),
        q: require("../../../../assets/pieces/raphael/wq.png"),
        r: require("../../../../assets/pieces/raphael/wr.png"),
        b: require("../../../../assets/pieces/raphael/wb.png"),
        n: require("../../../../assets/pieces/raphael/wn.png"),
        p: require("../../../../assets/pieces/raphael/wp.png"),
      },
      b: {
        k: require("../../../../assets/pieces/raphael/bk.png"),
        q: require("../../../../assets/pieces/raphael/bq.png"),
        r: require("../../../../assets/pieces/raphael/br.png"),
        b: require("../../../../assets/pieces/raphael/bb.png"),
        n: require("../../../../assets/pieces/raphael/bn.png"),
        p: require("../../../../assets/pieces/raphael/bp.png"),
      },
    },
  },
  {
    id: "michelangelo",
    images: {
      w: {
        k: require("../../../../assets/pieces/michelangelo/wk.png"),
        q: require("../../../../assets/pieces/michelangelo/wq.png"),
        r: require("../../../../assets/pieces/michelangelo/wr.png"),
        b: require("../../../../assets/pieces/michelangelo/wb.png"),
        n: require("../../../../assets/pieces/michelangelo/wn.png"),
        p: require("../../../../assets/pieces/michelangelo/wp.png"),
      },
      b: {
        k: require("../../../../assets/pieces/michelangelo/bk.png"),
        q: require("../../../../assets/pieces/michelangelo/bq.png"),
        r: require("../../../../assets/pieces/michelangelo/br.png"),
        b: require("../../../../assets/pieces/michelangelo/bb.png"),
        n: require("../../../../assets/pieces/michelangelo/bn.png"),
        p: require("../../../../assets/pieces/michelangelo/bp.png"),
      },
    },
  },
  {
    id: "leonardoDaVinci",
    images: {
      w: {
        k: require("../../../../assets/pieces/leonardoDaVinci/wk.png"),
        q: require("../../../../assets/pieces/leonardoDaVinci/wq.png"),
        r: require("../../../../assets/pieces/leonardoDaVinci/wr.png"),
        b: require("../../../../assets/pieces/leonardoDaVinci/wb.png"),
        n: require("../../../../assets/pieces/leonardoDaVinci/wn.png"),
        p: require("../../../../assets/pieces/leonardoDaVinci/wp.png"),
      },
      b: {
        k: require("../../../../assets/pieces/leonardoDaVinci/bk.png"),
        q: require("../../../../assets/pieces/leonardoDaVinci/bq.png"),
        r: require("../../../../assets/pieces/leonardoDaVinci/br.png"),
        b: require("../../../../assets/pieces/leonardoDaVinci/bb.png"),
        n: require("../../../../assets/pieces/leonardoDaVinci/bn.png"),
        p: require("../../../../assets/pieces/leonardoDaVinci/bp.png"),
      },
    },
  },
] as const satisfies readonly { id: string; images: PieceImages }[];

export type PieceSet = (typeof pieceSets)[number];
export type PieceSetId = PieceSet["id"];
