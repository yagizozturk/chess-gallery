import { describe, expect, it } from "@jest/globals";

import { googleIosUrlScheme } from "../../../../app.config";
import {
  dueSaveReminder,
  isIdentityTaken,
  linkedProviders,
  providerEmail,
  switchPrompt,
} from "@/features/auth/account-rules";

describe("isIdentityTaken", () => {
  it("is the codes Supabase gives for an identity or email of another user", () => {
    expect(isIdentityTaken({ code: "identity_already_exists", message: "Identity is already linked to another user" })).toBe(true);
    expect(isIdentityTaken({ code: "email_exists", message: "" })).toBe(true);
    expect(isIdentityTaken({ code: "user_already_exists", message: "" })).toBe(true);
  });

  it("matches the messages of servers that send no code", () => {
    expect(isIdentityTaken({ message: "Identity is already linked to another user" })).toBe(true);
    expect(isIdentityTaken({ message: "A user with this email address has already been registered" })).toBe(true);
  });

  it("is not any other error", () => {
    expect(isIdentityTaken(null)).toBe(false);
    expect(isIdentityTaken({ code: "manual_linking_disabled", message: "Manual linking is disabled" })).toBe(false);
    expect(isIdentityTaken({ code: "bad_jwt", message: "invalid JWT" })).toBe(false);
    expect(isIdentityTaken({ message: "Passed nonce and nonce in id_token should either both exist or not." })).toBe(false);
  });
});

describe("switchPrompt", () => {
  it("switches a fresh guest (still in onboarding) without asking: there is nothing to lose", () => {
    expect(switchPrompt(true, false)).toBe("quiet");
  });

  it("warns a guest with progress that it will be deleted", () => {
    expect(switchPrompt(true, true)).toBe("guest");
  });

  it("asks a saved account without the warning: it stays", () => {
    expect(switchPrompt(false, true)).toBe("account");
    expect(switchPrompt(false, false)).toBe("account");
  });
});

describe("dueSaveReminder", () => {
  it("reminds at the 1st, 3rd and 10th completed painting", () => {
    expect(dueSaveReminder(0, 0)).toBeNull();
    expect(dueSaveReminder(1, 0)).toBe(1);
    expect(dueSaveReminder(2, 1)).toBeNull();
    expect(dueSaveReminder(3, 1)).toBe(3);
    expect(dueSaveReminder(9, 3)).toBeNull();
    expect(dueSaveReminder(10, 3)).toBe(10);
    expect(dueSaveReminder(30, 10)).toBeNull();
  });

  it("reminds once, at the highest milestone, when several were passed", () => {
    expect(dueSaveReminder(5, 0)).toBe(3);
    expect(dueSaveReminder(12, 0)).toBe(10);
    expect(dueSaveReminder(12, 1)).toBe(10);
  });

  it("does not repeat a milestone already shown", () => {
    expect(dueSaveReminder(1, 1)).toBeNull();
    expect(dueSaveReminder(3, 3)).toBeNull();
  });
});

describe("linkedProviders", () => {
  it("lists Apple and Google in a fixed order, nothing for a guest", () => {
    expect(linkedProviders([])).toEqual([]);
    expect(linkedProviders(undefined)).toEqual([]);
    expect(linkedProviders([{ provider: "google" }, { provider: "apple" }])).toEqual(["apple", "google"]);
    expect(linkedProviders([{ provider: "anonymous" }, { provider: "google" }])).toEqual(["google"]);
  });
});

describe("providerEmail", () => {
  const identities = [
    { provider: "apple", identity_data: { email: "x1y2@privaterelay.appleid.com" } },
    { provider: "google", identity_data: { email: "ada@example.com" } },
  ];

  it("is the email of that identity", () => {
    expect(providerEmail(identities, "google")).toBe("ada@example.com");
  });

  it("hides Apple's private relay address and missing emails", () => {
    expect(providerEmail(identities, "apple")).toBeNull();
    expect(providerEmail([{ provider: "google", identity_data: {} }], "google")).toBeNull();
    expect(providerEmail([], "google")).toBeNull();
  });
});

describe("googleIosUrlScheme", () => {
  it("reverses the iOS client ID", () => {
    expect(googleIosUrlScheme("1234-def.apps.googleusercontent.com")).toBe("com.googleusercontent.apps.1234-def");
    expect(googleIosUrlScheme(" 1234-def.apps.googleusercontent.com\n")).toBe("com.googleusercontent.apps.1234-def");
  });

  it("refuses something that is not an iOS client ID", () => {
    expect(() => googleIosUrlScheme("com.chessgallery.app")).toThrow();
  });
});
