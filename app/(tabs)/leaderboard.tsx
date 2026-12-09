import { useTranslation } from "react-i18next";

import { PlaceholderScreen } from "@/components/placeholder-screen";

export default function LeaderboardScreen() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      eyebrow={t("leaderboard.eyebrow")}
      title={t("leaderboard.title")}
      symbol="trophy.fill"
      description={t("leaderboard.description")}
    />
  );
}
