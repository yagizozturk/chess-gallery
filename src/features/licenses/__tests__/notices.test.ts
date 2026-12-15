import { describe, expect, it } from "@jest/globals";

import notices from "@/features/licenses/notices.json";
import { dependencies } from "../../../../package.json";

/** Dependencies that are not in the app: the image scripts' library and Expo Router's web peer. */
const NOT_SHIPPED = ["sharp", "react-dom"];

describe("licence notices", () => {
  it("list every dependency (if not: npm run licenses)", () => {
    const listed = new Set(notices.libraries.map(({ name }) => name));
    const missing = Object.keys(dependencies).filter((name) => !listed.has(name) && !NOT_SHIPPED.includes(name));
    expect(missing).toEqual([]);
  });

  it("carry a text for every entry", () => {
    for (const { name, text } of [...notices.art, ...notices.libraries]) {
      expect([name, (notices.texts[text] ?? "").length > 100]).toEqual([name, true]);
    }
  });

});
