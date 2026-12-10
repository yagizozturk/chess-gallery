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

  it("carry the Cburnett copyright and BSD terms", () => {
    const pieces = notices.art.find(({ name }) => name.includes("Cburnett"));
    expect(pieces?.license).toBe("BSD-3-Clause");
    const text = notices.texts[pieces!.text];
    expect(text).toContain("Copyright (c) 2006 Colin M.L. Burnett");
    expect(text).toContain("Redistributions in binary form must reproduce the above copyright notice");
  });
});
