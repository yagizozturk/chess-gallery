import { type ComponentRef, type Ref, useState } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, StyleSheet, TextInput } from "react-native";

import { isExpectedError, RpcError } from "@/api/errors";
import { useProfile, useSetDisplayName } from "@/api/profile";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { useToast } from "@/components/toast";
import { requireOnline } from "@/features/offline/require-online";
import { useAuth } from "@/features/auth/auth-provider";
import { colors, playFonts, radius, spacing } from "@/theme";

const MAX_NAME_LENGTH = 40;

export type NameInput = ComponentRef<typeof TextInput>;

/**
 * Profile: the player's username. The server refuses a name another player has (case-insensitive).
 * `inputRef` lets the profile's name (with its pencil) focus the field.
 */
export function NameCard({ inputRef }: { inputRef?: Ref<NameInput> }) {
  const { t } = useTranslation();
  const toast = useToast();
  const auth = useAuth();
  const userId = auth.status === "signed-in" ? auth.session.user.id : null;
  const current = useProfile(userId).data?.display_name ?? "";
  // null until the player edits, so the field follows the saved name.
  const [draft, setDraft] = useState<string | null>(null);
  const setName = useSetDisplayName();

  const value = draft ?? current;
  const trimmed = value.trim();
  const changed = trimmed.length > 0 && trimmed !== current;

  const save = () => {
    if (!changed || setName.isPending || !requireOnline(toast, t)) return;
    setName.mutate(trimmed, {
      onSuccess: () => {
        setDraft(null);
        Keyboard.dismiss();
        toast.show({ title: t("settings.nameSaved"), tone: "success" });
      },
    });
  };

  const error = setName.error;
  // Not one the player can put right by another name: the button tries again.
  const failed = error !== null && !isExpectedError(error);
  const errorText =
    error instanceof RpcError && error.code === "display_name_taken"
      ? t("settings.nameTaken")
      : error instanceof RpcError && error.code === "display_name_too_long"
        ? t("settings.nameTooLong")
        : error
          ? t("settings.nameError")
          : null;

  return (
    <Card>
      <AppText variant="label">{t("settings.nameSection")}</AppText>
      <AppText variant="caption">{t("settings.nameHint")}</AppText>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => {
          setDraft(text);
          if (setName.error) setName.reset();
        }}
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        keyboardAppearance="dark"
        returnKeyType="done"
        onSubmitEditing={save}
        selectionColor={colors.violet}
        style={[styles.input, errorText ? styles.inputError : null]}
        accessibilityLabel={t("settings.nameLabel")}
      />
      {errorText ? (
        <AppText variant="caption" style={styles.error}>
          {errorText}
        </AppText>
      ) : null}
      <Button
        variant="secondary"
        title={t(failed ? "common.retry" : "settings.nameSave")}
        disabled={!changed}
        loading={setName.isPending}
        onPress={save}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  input: {
    fontFamily: playFonts.heading,
    fontSize: 22,
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger },
});
