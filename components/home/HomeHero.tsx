import Link from "next/link";
import { getImageProps } from "next/image";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { FALYA_CONTACT } from "@/lib/data/menuData";
import { withImageVersion } from "@/lib/utils/cacheBustImage";

const ORDER_URL = `https://wa.me/${FALYA_CONTACT.whatsappNumber}?text=${encodeURIComponent(
  "Halo Falya, saya ingin order Hampers Nasi Liwet.",
)}`;

// Elemen LCP: eager + prioritas tinggi. Jangan pakai `preload` — ada tiga
// gambar berbeda per layar, dan hanya satu yang boleh diunduh.
const common = {
  alt: "Hampers nasi liwet Falya dalam besek bambu berisi nasi liwet bakar, ayam bakar, tahu, tempe, sambal dan lalapan",
  sizes: "100vw",
  loading: "eager",
  fetchPriority: "high",
} as const;

function heroImage(name: string, width: number, height: number) {
  return getImageProps({
    ...common,
    src: withImageVersion(`/images/hero/hampers-nasi-liwet-${name}.webp`),
    width,
    height,
  }).props;
}

/**
 * Hero homepage: satu foto penuh, dengan komposisi berbeda per layar.
 *   landscape          → desktop (teks di kiri)
 *   portrait ≥ 640px   → tablet  (teks di atas)
 *   portrait < 640px   → mobile  (teks di atas)
 *
 * Tinggi dibatasi terhadap lebar layar (vw) supaya object-cover tidak
 * memotong hampers di layar yang sangat tinggi atau sangat lebar. Di layar
 * portrait foto digeser turun (top-20/top-24) agar teks & tombol tidak
 * menimpa hampers; celah di atasnya menyatu lewat gradasi gelap.
 */
export default function HomeHero() {
  const desktop = heroImage("desktop", 2000, 1125);
  const tablet = heroImage("tablet", 1500, 2000);
  const mobile = heroImage("mobile", 1125, 2000);

  return (
    <section className="relative isolate w-full overflow-hidden bg-[#140f0d] h-[clamp(5rem+158vw,100svh,5rem+177vw)] sm:portrait:h-[clamp(6rem+128vw,100svh,6rem+133vw)] landscape:h-[min(56.25vw,max(100svh,50vw))] landscape:min-h-[440px]">
      {/* Penanda untuk Navbar: transparan selama area ini masih terlihat */}
      <div
        data-hero-top
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-20 pointer-events-none"
      />

      <picture>
        <source
          media="(orientation: landscape)"
          srcSet={desktop.srcSet}
          sizes="100vw"
          width={2000}
          height={1125}
        />
        <source
          media="(min-width: 640px)"
          srcSet={tablet.srcSet}
          sizes="100vw"
          width={1500}
          height={2000}
        />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- alt ada di `common` */}
        <img
          {...mobile}
          className="absolute inset-x-0 top-20 -z-20 w-full h-[177.8vw] sm:portrait:top-24 sm:portrait:h-[133.4vw] landscape:top-0 landscape:h-full object-cover landscape:object-[100%_30%]"
        />
      </picture>

      {/* Gradasi tipis hanya di area teks & navbar, makanan tetap terang */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 pointer-events-none bg-[linear-gradient(to_bottom,#140f0d_5rem,rgb(20_15_13/0.55)_14rem,transparent_22rem)] sm:portrait:bg-[linear-gradient(to_bottom,#140f0d_6rem,rgb(20_15_13/0.5)_20rem,transparent_30rem)] landscape:bg-[linear-gradient(to_right,rgb(20_15_13/0.8),rgb(20_15_13/0.5)_30%,transparent_60%)]"
      />

      <div className="h-full max-w-[1200px] mx-auto px-4 sm:px-6 pt-22 sm:portrait:pt-26 landscape:pt-20 landscape:pb-[8%] flex flex-col justify-start landscape:justify-center">
        <div className="max-w-md sm:portrait:max-w-xl landscape:max-w-[min(38vw,32rem)] text-white">
          <h1 className="text-[clamp(1.75rem,10vw,2.25rem)] sm:portrait:text-6xl landscape:text-[clamp(2rem,1rem+2.5vw,3.25rem)] font-extrabold leading-[1.1] tracking-tight text-balance">
            Hampers Spesial, Penuh Cita Rasa
          </h1>
          <p className="mt-3 sm:mt-5 text-base sm:portrait:text-xl lg:landscape:text-lg landscape:max-w-xs leading-relaxed text-white/90 text-pretty">
            Hampers nasi liwet lengkap dengan ayam bakar, sambal dan lalapan.
          </p>
          <div className="mt-5 sm:mt-7 flex flex-wrap gap-2 sm:gap-3">
            <Button asChild className="h-12 px-3 min-[360px]:px-5 gap-2 sm:portrait:text-base focus-visible:ring-white">
              <a
                href={ORDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Order via WhatsApp"
              >
                <WhatsAppIcon className="w-5 h-5" />
                Order
              </a>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-12 px-3 min-[360px]:px-4 sm:px-5 sm:portrait:text-base border-white/80 text-white hover:bg-white/15 focus-visible:ring-white"
            >
              <Link href="/nasi-liwet">Menu Paket Nasi Liwet</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
