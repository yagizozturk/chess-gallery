import { useTranslation } from "react-i18next";

import { PlaceholderScreen } from "@/components/placeholder-screen";

export default function GalleryScreen() {
  const { t } = useTranslation();
  return (
    <PlaceholderScreen
      eyebrow={t("gallery.eyebrow")}
      title={t("gallery.title")}
      icon={require("../../assets/icons/icon-gallery.png")}
      description={t("gallery.description")}
    />
  );
}
