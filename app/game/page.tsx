import type { Metadata } from "next";
import { Baloo_2 } from "next/font/google";
import { withImageVersion } from "@/lib/utils/cacheBustImage";
import GameClient from "./GameClient";

const baloo = Baloo_2({ subsets: ["latin"], weight: ["600", "800"], display: "swap" });

const title = "Falya Terbang: Main Game, Dapat Risol Gratis | Falya Risol Mayo";
const description =
  "Bantu Falya terbang dengan ransel jet mayo. Raih skor 10, 20, atau 35 dan dapatkan voucher Es Teh, Risol Mayo, atau Risol Mozza gratis di Falya Balikpapan.";
const image = withImageVersion("/images/game/bagikan.jpg");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://www.falyarisol.com/game" },
  openGraph: {
    title: "Falya Terbang: main, dapat risol gratis!",
    description,
    url: "https://www.falyarisol.com/game",
    siteName: "Falya Risol Mayo",
    images: [{ url: image, width: 1200, height: 630, alt: "Game Falya Terbang" }],
    locale: "id_ID",
    type: "website",
  },
  twitter: { card: "summary_large_image", images: [image] },
};

export default function GamePage() {
  return (
    <GameClient
      fontClass={baloo.className}
      fontFamily={baloo.style.fontFamily}
      images={{
        falya: withImageVersion("/images/game/falya.webp"),
        word: withImageVersion("/images/game/falya-word.webp"),
      }}
    />
  );
}
