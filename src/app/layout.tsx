import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Webhooks · Discord webhook sender",
  description:
    "Envoie et modifie des messages de webhook Discord : embeds, Components V2, fichiers, fils et forums. / Send and edit Discord webhook messages.",
  referrer: "no-referrer",
};

export const viewport: Viewport = {
  themeColor: "#313338",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
