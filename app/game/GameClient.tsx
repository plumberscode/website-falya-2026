"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { FALYA_CONTACT } from "@/lib/data/menuData";
import {
  type Game,
  mountGame,
  type Phase,
  type RunResult,
  store,
  type Ticket,
} from "@/lib/game/play";
import {
  canClaim,
  claimMessage,
  type ClaimedVoucher,
  type ClaimLimit,
  formatDate,
  isLimited,
  nextReward,
  REWARDS,
  rewardFor,
  rupiah,
} from "@/lib/game/rewards";
import styles from "./game.module.css";

const LINES = [
  "Falya mendarat di mayo.",
  "Untung mendaratnya empuk.",
  "Mayonya tumpah semua!",
  "Falya jadi ekstra mayo.",
  "Sedikit lagi, coba lagi!",
];
const VOUCHER_KEY = "falya.voucher";
/** Tiket diperbarui sebelum masa berlakunya di server (6 jam) habis. */
const TICKET_FRESH_MS = 4 * 60 * 60 * 1000;

type Over = RunResult & { line: string };
type View = "score" | "form" | "voucher";

function savedVoucher(): ClaimedVoucher | null {
  try {
    const v = JSON.parse(store.get(VOUCHER_KEY) ?? "null") as ClaimedVoucher | null;
    return v && new Date(v.expiresAt) > new Date() ? v : null;
  } catch {
    return null;
  }
}

type Props = { fontClass: string; fontFamily: string; images: { falya: string; word: string } };

export default function GameClient({ fontClass, fontFamily, images }: Props) {
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  /** Permainan terbaik yang belum ditukar. Tetap ada walau pemain main lagi. */
  const claimableRef = useRef<RunResult | null>(null);
  const claimCountRef = useRef(0);

  /** Batas klaim HP ini menurut server, diperbarui tiap mengambil tiket. */
  const limitRef = useRef<ClaimLimit | null>(null);

  const [phase, setPhase] = useState<Phase>("ready");
  const [muted, setMuted] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [claimable, setClaimable] = useState<RunResult | null>(null);
  const [limit, setLimit] = useState<ClaimLimit | null>(null);
  const [voucher, setVoucher] = useState<ClaimedVoucher | null>(null);
  const [view, setView] = useState<View>("score");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const { falya, word } = images;
  useEffect(() => {
    let ticket: (Ticket & { at: number }) | null = null;
    let loading = false;
    let timer = 0;

    async function loadTicket() {
      if (loading || (ticket && Date.now() - ticket.at < TICKET_FRESH_MS)) return;
      loading = true;
      const claims = claimCountRef.current;
      try {
        const res = await fetch("/api/game/ticket", { method: "POST" });
        if (res.ok) {
          const data = (await res.json()) as Ticket & { limit: ClaimLimit | null };
          ticket = { ticket: data.ticket, seed: data.seed, at: Date.now() };
          // Klaim yang selesai selagi permintaan ini berjalan lebih baru datanya.
          if (claims === claimCountRef.current) updateLimit(data.limit);
        }
      } catch {
        // Offline: tetap bisa main, hanya tanpa voucher. Dicoba lagi sesudah kalah.
      }
      loading = false;
    }
    const onVisible = () => {
      if (!document.hidden) loadTicket();
    };
    document.addEventListener("visibilitychange", onVisible);
    loadTicket();

    const game = mountGame({
      stage: stageRef.current!,
      canvas: canvasRef.current!,
      images: { falya, word },
      font: fontFamily,
      takeTicket() {
        const taken = ticket;
        ticket = null;
        // Siapkan tiket berikutnya selagi main, supaya pemain yang langsung
        // main lagi di jaringan lambat tetap bisa mendapat voucher.
        loadTicket();
        return taken;
      },
      canTapToRestart: () => !claimableRef.current,
      onMuted: setMuted,
      onPhase(next) {
        if (next === "play") {
          clearTimeout(timer);
          setOver(null);
        }
        setPhase(next);
      },
      onOver(result) {
        loadTicket();
        const reward = result.ticket ? rewardFor(result.score) : null;
        if (
          reward &&
          canClaim(reward, limitRef.current) &&
          result.score > (claimableRef.current?.score ?? 0)
        ) {
          claimableRef.current = result;
          setClaimable(result);
        }
        const line = LINES[Math.floor(Math.random() * LINES.length)];
        timer = window.setTimeout(() => {
          setVoucher(savedVoucher());
          setError("");
          setView("score");
          setOver({ ...result, line });
        }, 420);
      },
    });
    gameRef.current = game;
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(timer);
      game.destroy();
      gameRef.current = null;
    };
  }, [falya, word, fontFamily]);

  function updateLimit(next: ClaimLimit | null) {
    limitRef.current = next;
    setLimit(next);
  }

  async function claim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!claimable || sending) return;
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/game/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket: claimable.ticket,
          log: claimable.log,
          name: form.get("name"),
          phone: form.get("phone"),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        store.set(VOUCHER_KEY, JSON.stringify(data.voucher));
        claimCountRef.current++;
        updateLimit(data.limit);
        claimableRef.current = null;
        setClaimable(null);
        setVoucher(data.voucher);
        setView("voucher");
      } else {
        setError(data.error);
        const wanted = rewardFor(claimable.score);
        if (data.limit && wanted && !canClaim(wanted, data.limit)) {
          // HP ini sudah mengambil voucher, misalnya di tab lain.
          updateLimit(data.limit);
          claimableRef.current = null;
          setClaimable(null);
          setView("score");
        }
      }
    } catch {
      setError("Koneksi terputus. Coba lagi, ya.");
    }
    setSending(false);
  }

  const reward = claimable ? rewardFor(claimable.score) : null;
  const limited = isLimited(limit) ? limit : null;
  /** Vouchernya masih aktif, jadi bisa ditukar dengan hadiah yang lebih tinggi. */
  const swapping = limited !== null && limited.above !== null;
  const upcoming =
    over && (!limited || swapping)
      ? nextReward(Math.max(over.score, claimable?.score ?? 0, limited?.above ?? 0))
      : null;
  /** Hadiah di panel berasal dari permainan sebelumnya, bukan yang barusan. */
  const earlier = !!reward && over?.ticket !== claimable?.ticket;
  const restart = () => gameRef.current?.restart();

  return (
    <main ref={stageRef} className={`${styles.stage} ${fontClass}`}>
      <canvas ref={canvasRef} className={styles.canvas} aria-label="Area permainan Falya Terbang" />
      <div className={styles.ui}>
        {phase === "ready" && (
          <section className={`${styles.apron} ${styles.start}`}>
            <Buttons />
            <h1>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={word} alt="Falya" />
              <span>Terbang</span>
            </h1>
          </section>
        )}

        {(phase === "ready" || phase === "pause") && (
          <div className={styles.hint}>
            <b>{phase === "pause" ? "Ketuk untuk lanjut" : "Ketuk untuk terbang"}</b>
            {phase === "ready" && (
              <p>
                Skor{" "}
                {REWARDS.map((r) => r.score)
                  .join(", ")
                  .replace(/, (\d+)$/, ", atau $1")}{" "}
                dapat hadiah gratis!
              </p>
            )}
          </div>
        )}

        {phase === "over" && over && (
          <section className={`${styles.apron} ${styles.over}`}>
            <Buttons />
            {view === "score" && (
              <div role="status">
                <h2>{earlier ? "Hadiahmu menunggu" : reward ? "Kamu dapat hadiah!" : "Ceprot!"}</h2>
                <p>
                  {reward
                    ? `${reward.name} gratis, minimal belanja ${rupiah(reward.minPurchase)}.${swapping ? " Ini menggantikan voucher lamamu." : ""}`
                    : over.score
                      ? over.line
                      : "Ketuk berkali-kali supaya tetap naik."}
                </p>
                <div className={styles.pocket}>
                  <div>
                    Skor<b>{over.score}</b>
                  </div>
                  <div className={over.record ? styles.record : undefined}>
                    {over.record ? "Rekor baru!" : "Terbaik"}
                    <b>{over.best}</b>
                  </div>
                </div>
                {!reward && !limited && rewardFor(over.score) && !over.ticket && (
                  <p>Voucher belum bisa diklaim karena koneksi terputus saat mulai main.</p>
                )}
                {limited && !reward ? (
                  <p className={styles.next}>
                    Voucher minggu ini sudah kamu ambil, bisa lagi mulai {formatDate(limited.until)}
                    .
                    {upcoming &&
                      ` Skor ${upcoming.score} bisa menukarnya dengan ${upcoming.name} gratis.`}
                  </p>
                ) : (
                  upcoming && (
                    <p className={styles.next}>
                      {upcoming.score - over.score} poin lagi untuk {upcoming.name} gratis
                    </p>
                  )
                )}
                {reward && (
                  <button type="button" className={styles.primary} onClick={() => setView("form")}>
                    Ambil voucher
                  </button>
                )}
                <button
                  type="button"
                  className={reward ? styles.secondary : styles.primary}
                  onClick={restart}
                >
                  Main lagi
                </button>
                {voucher ? (
                  <button type="button" className={styles.link} onClick={() => setView("voucher")}>
                    Lihat voucher saya
                  </button>
                ) : (
                  !reward && (
                    <Link href="/menu" className={styles.link}>
                      Lihat menu Falya
                    </Link>
                  )
                )}
              </div>
            )}

            {view === "form" && reward && (
              <form onSubmit={claim}>
                <h2>{reward.name} gratis</h2>
                <label>
                  Nama
                  <input name="name" autoComplete="name" required minLength={2} maxLength={60} />
                </label>
                <label>
                  Nomor WhatsApp
                  <input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0812 3456 7890"
                    required
                    aria-describedby="phone-note"
                  />
                </label>
                <p id="phone-note" className={styles.note}>
                  Voucher hanya berlaku untuk nomor ini, satu kali seminggu. Datamu dipakai untuk
                  mengecek voucher.{" "}
                  <Link href="/kebijakan-privasi#game" target="_blank">
                    Kebijakan privasi
                  </Link>
                </p>
                <p role="alert" className={styles.error}>
                  {error}
                </p>
                <button type="submit" className={styles.primary} disabled={sending}>
                  {sending ? "Sebentar…" : "Buat kode voucher"}
                </button>
                <button type="button" className={styles.link} onClick={() => setView("score")}>
                  Kembali
                </button>
              </form>
            )}

            {view === "voucher" && voucher && (
              <div>
                <h2>Voucher kamu</h2>
                <div className={styles.code}>
                  <b>{voucher.code}</b>
                  {voucher.rewardName} gratis
                </div>
                <p>
                  Minimal belanja {rupiah(voucher.minPurchase)}. Berlaku sampai{" "}
                  {formatDate(voucher.expiresAt)}.
                </p>
                <a
                  className={styles.primary}
                  href={`https://wa.me/${FALYA_CONTACT.whatsappNumber}?text=${encodeURIComponent(
                    claimMessage(voucher, location.origin),
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon className={styles.wa} />
                  Kirim ke WhatsApp
                </a>
                <button type="button" className={styles.secondary} onClick={restart}>
                  Main lagi
                </button>
                <Link href="/menu" className={styles.link}>
                  Lihat menu Falya
                </Link>
              </div>
            )}
          </section>
        )}

        <button
          type="button"
          className={styles.mute}
          aria-pressed={muted}
          aria-label="Matikan suara"
          onClick={(e) => {
            gameRef.current?.toggleMute();
            e.currentTarget.blur();
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
            <path
              d={
                muted
                  ? "M16 9.5l5 5M21 9.5l-5 5"
                  : "M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
              }
            />
          </svg>
        </button>
      </div>
    </main>
  );
}

/** Dua kancing celemek Falya di sudut atas panel. */
function Buttons() {
  return (
    <>
      <i className={styles.stud} />
      <i className={styles.stud} />
    </>
  );
}
