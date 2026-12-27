import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { REWARDS, rupiah, VOUCHER_DAYS } from "@/lib/game/rewards";
import { withImageVersion } from "@/lib/utils/cacheBustImage";

/** Foto hadiah menurut skornya. Nama dan syaratnya tetap dari lib/game/rewards.ts. */
const PHOTOS: Record<number, { src: string; alt: string }> = {
  10: { src: "/images/item-iced-tea.webp", alt: "Segelas es teh dengan lemon dan daun mint" },
  20: {
    src: "/images/2026/risol-mayo-2026.webp",
    alt: "Risol mayo Falya, satu dibelah memperlihatkan isinya",
  },
  35: { src: "/images/2026/risol-mozza-2026.webp", alt: "Risol mozza Falya di atas piring putih" },
};

const SCENE_SIZES = "(min-width: 1200px) 680px, (min-width: 1024px) 58vw, 100vw";

function sceneImage(name: string, width: number, height: number) {
  return getImageProps({
    alt: "Dapur dalam game Falya Terbang, dengan rolling pin dan tumpukan kotak Falya sebagai rintangan",
    src: withImageVersion(`/images/game/cta-dapur-${name}.webp`),
    width,
    height,
    sizes: SCENE_SIZES,
  }).props;
}

/**
 * Ajakan main game "Falya Terbang", tepat di bawah hero homepage.
 * Gambar dapur dan ransel mayo dirender dari kode game (lib/game/art.ts).
 */
export default function GameCta() {
  const desktop = sceneImage("desktop", 1296, 720);
  const mobile = sceneImage("mobile", 716, 472);

  return (
    <section
      aria-labelledby="game-cta-title"
      className="bg-[#fff8ef] py-14 sm:py-20 lg:pt-26 lg:pb-22"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] lg:gap-x-14">
        <div className="lg:self-end">
          <span className="text-xs font-bold uppercase tracking-widest text-[#a82868] block mb-3 lg:mb-4">
            Game Falya Terbang
          </span>
          <h2
            id="game-cta-title"
            className="text-[1.75rem] sm:text-4xl lg:text-[2.5rem] leading-[1.15] font-extrabold text-[#241b18] tracking-tight text-balance"
          >
            Main Game, Dapat Risol Gratis
          </h2>
          <p className="mt-3 lg:mt-4 text-base leading-relaxed text-[#665b56] text-pretty">
            Bantu Falya terbang pakai ransel mayo dan lewati rintangan dapur. Capai skornya, bawa
            pulang hadiahnya.
          </p>
          <Button asChild className="mt-5 lg:mt-7 w-full sm:w-auto h-13 px-7 gap-2.5 text-base">
            <Link href="/game">
              <Play className="w-5 h-5" aria-hidden="true" />
              Main Sekarang
            </Link>
          </Button>
        </div>

        <div className="mt-14 lg:mt-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          <div className="relative aspect-[358/236] sm:aspect-[9/5]">
            <picture>
              <source
                media="(min-width: 640px)"
                srcSet={desktop.srcSet}
                sizes={SCENE_SIZES}
                width={1296}
                height={720}
              />
              {/* eslint-disable-next-line jsx-a11y/alt-text -- alt ada di sceneImage() */}
              <img {...mobile} className="w-full h-full object-cover rounded-[18px] sm:rounded-[24px]" />
            </picture>
            <Image
              src={withImageVersion("/images/game/cta-falya.webp")}
              alt="Falya terbang dengan ransel jet berisi mayo"
              width={569}
              height={815}
              sizes="(min-width: 1024px) 230px, 36vw"
              className="absolute left-[13%] -top-[11%] w-[36%] sm:left-[17%] sm:-top-[12%] sm:w-[33%] h-auto motion-safe:animate-[falya-terbang_3.2s_ease-in-out_infinite]"
            />
          </div>

          <ul
            aria-label="Hadiah game"
            className="relative -mt-7 sm:-mt-11 px-2 sm:px-6 grid grid-cols-3 gap-2 sm:gap-4"
          >
            {REWARDS.map((reward) => (
              <li
                key={reward.score}
                className="bg-white rounded-2xl sm:rounded-[18px] overflow-hidden shadow-[0_8px_24px_rgba(36,27,24,0.08)]"
              >
                <div className="relative aspect-square sm:aspect-[4/3] bg-[#f7ebdd]">
                  {PHOTOS[reward.score] && (
                    <Image
                      src={withImageVersion(PHOTOS[reward.score].src)}
                      alt={PHOTOS[reward.score].alt}
                      fill
                      sizes="(min-width: 1024px) 210px, 33vw"
                      className="object-cover"
                    />
                  )}
                  <span className="absolute left-2 top-2 sm:left-3 sm:top-3 px-2 py-1 sm:px-2.5 rounded-full bg-[#a82868] text-white text-xs sm:text-[13px] leading-tight font-bold">
                    Skor {reward.score}
                  </span>
                </div>
                <div className="px-2 pt-2.5 pb-3 sm:px-4 sm:pt-3.5 sm:pb-4">
                  <h3 className="text-sm sm:text-base leading-snug font-bold text-[#241b18]">
                    {reward.name}
                  </h3>
                  <p className="mt-1 text-xs sm:text-[13px] leading-snug text-[#665b56]">
                    Min. belanja{" "}
                    <span className="whitespace-nowrap">{rupiah(reward.minPurchase)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-5 lg:self-start lg:max-w-[380px] text-sm leading-relaxed text-[#665b56] text-center lg:text-left text-balance lg:text-wrap">
          Langsung main di browser, tanpa unduh aplikasi. Satu orang hanya berhak mendapat satu
          voucher (nilai tertinggi) dan berlaku {VOUCHER_DAYS} hari sejak didapat.
        </p>
      </div>
    </section>
  );
}
