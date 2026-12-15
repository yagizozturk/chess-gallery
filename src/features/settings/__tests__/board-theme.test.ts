import { describe, expect, it, jest } from "@jest/globals";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import { boardThemeFor, DEFAULT_BOARD_THEME } from "@/features/settings/board-theme-setting";
import { en } from "@/i18n/en";
import { boardThemes } from "@/theme";

describe("board themes", () => {
  it("has ten themes with unique ids, the default first", () => {
    expect(boardThemes).toHaveLength(10);
    expect(new Set(boardThemes.map((theme) => theme.id)).size).toBe(10);
    expect(boardThemes[0].id).toBe(DEFAULT_BOARD_THEME);
  });

  it("gives every theme a name and a lighter light square", () => {
    const luminance = (hex: string) => {
      const channel = (i: number) => parseInt(hex.slice(i, i + 2), 16);
      return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
    };
    for (const theme of boardThemes) {
      expect(en.settings.boardThemes[theme.id]).toBeTruthy();
      expect(luminance(theme.light)).toBeGreaterThan(luminance(theme.dark));
    }
  });

  it("falls back to the default for an unknown or missing id", () => {
    expect(boardThemeFor("ocean").id).toBe("ocean");
    expect(boardThemeFor("gone").id).toBe(DEFAULT_BOARD_THEME);
    expect(boardThemeFor(null).id).toBe(DEFAULT_BOARD_THEME);
  });
});
