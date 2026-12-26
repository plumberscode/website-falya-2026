/**
 * Inti permainan "Falya Terbang": gerak, rintangan, dan skor. Tanpa DOM dan
 * tanpa Math.random, karena file ini dipakai di DUA tempat:
 * - browser, untuk memainkan game (lib/game/play.ts)
 * - server, untuk memutar ulang ketukan pemain dan menghitung skornya sendiri
 *   sebelum memberi voucher (app/api/game/claim/route.ts)
 *
 * Ubah angka atau urutan pemakaian `random` di sini hanya bersamaan dengan
 * menaikkan SIM_VERSION. Tanpa itu, permainan yang sedang berjalan saat situs
 * diperbarui akan dihitung berbeda oleh server.
 */
export const SIM_VERSION = 1;

/** Angka rasa main. Dunia selalu setinggi 720 satuan; lebarnya mengikuti layar. */
export const TUNE = {
  gravity: 1450, // tarikan turun
  boost: 440, // dorongan naik tiap ketukan
  maxFall: 520,
  speed: [155, 225], // kecepatan awal dan akhir
  gap: [242, 166], // celah awal dan akhir
  spacing: [305, 275], // jarak antar rintangan
  ramp: 22, // makin besar, makin pelan naiknya kesulitan
  moveFrom: 15, // mulai skor ini sebagian rintangan bergerak
} as const;

export const H = 720;
export const FLOOR = 630;
/** Skala gambar Falya ke dunia. */
export const SPR = 112 / 635;
/** Lebar tumpukan kotak. */
export const BW = 88;
export const TICKS_PER_SECOND = 120;
const DT = 1 / TICKS_PER_SECOND;

/** Setelah 10 menit catatan berhenti; hadiah tertinggi jauh di bawah itu. */
export const MAX_TICKS = 10 * 60 * TICKS_PER_SECOND;
export const MAX_TAPS = 6000;
export const MAX_SIZES = 60;
export const MIN_WIDTH = 200;
export const MAX_WIDTH = 4000;

export type Obstacle = {
  x: number;
  c: number;
  y: number;
  gap: number;
  mv: number;
  ph: number;
  top: "pin" | "whisk";
  low: number;
  done: boolean;
};

export type Flyer = { x: number; y: number; vy: number; rot: number };

/** Catatan satu permainan: tick tiap ketukan, dan lebar dunia sejak tick tertentu. */
export type RunLog = { taps: number[]; sizes: [number, number][] };

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const flyerX = (width: number) => clamp(width * 0.3, 104, 300);

/** mulberry32: acak yang urutannya sama di semua perangkat untuk seed yang sama. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let q = Math.imul(a ^ (a >>> 15), 1 | a);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
}

type Shape = [x: number, y: number, w: number, h: number, r: number];

/** Bentuk tabrakan sedikit lebih kecil daripada gambarnya, supaya kalah terasa adil. */
function shapes(o: Obstacle): Shape[] {
  const a = o.y - o.gap / 2;
  const b = o.y + o.gap / 2;
  const top: Shape[] =
    o.top === "pin"
      ? [
          [o.x - 29, -60, 58, a - 46 + 60, 12],
          [o.x - 9, a - 60, 18, 58, 9],
        ]
      : [
          [o.x - 14, -60, 28, a - 120 + 60, 6],
          [o.x - 36, a - 106, 72, 103, 35],
        ];
  return [...top, [o.x - BW / 2 + 3, b + 2, BW - 6, 800, 5]];
}

function touch(cx: number, cy: number, r: number, [x, y, w, h, q]: Shape) {
  const dx = Math.max(Math.abs(cx - x - w / 2) - w / 2 + q, 0);
  const dy = Math.max(Math.abs(cy - y - h / 2) - h / 2 + q, 0);
  return dx * dx + dy * dy < (r + q) * (r + q);
}

export class Sim {
  readonly f: Flyer;
  obs: Obstacle[] = [];
  score = 0;
  tick = 0;
  over = false;
  /** Jarak yang ditempuh pada langkah terakhir, untuk menggeser latar. */
  moved = 0;

  private readonly random: () => number;
  private width: number;
  private scroll = 0;
  private nextAt = 0;
  private lastGap = 330;

  constructor(seed: number, width: number) {
    this.random = seeded(seed);
    this.width = width;
    this.f = { x: flyerX(width), y: 330, vy: 0, rot: 0 };
    let x = this.f.x + 370;
    for (; x < width + 60; x += TUNE.spacing[0]) this.spawn(0, x);
    this.nextAt = x - width - 60;
  }

  level() {
    return 1 - Math.exp(-this.score / TUNE.ramp);
  }

  boost() {
    this.f.vy = -TUNE.boost;
  }

  resize(width: number) {
    const x = flyerX(width);
    for (const o of this.obs) o.x += x - this.f.x;
    this.f.x = x;
    this.width = width;
  }

  private range(a: number, b: number) {
    return a + this.random() * (b - a);
  }

  private spawn(k: number, x: number) {
    const gap = lerp(TUNE.gap[0], TUNE.gap[1], k);
    const reach = lerp(105, 200, k);
    const lo = 84 + gap / 2;
    const hi = FLOOR - 72 - gap / 2;
    let c = clamp(this.lastGap + this.range(-reach, reach), lo, hi);
    this.lastGap = c;
    const mv = this.score >= TUNE.moveFrom && this.random() < 0.4 ? this.range(18, 34) : 0;
    if (mv) c = clamp(c, lo + mv, hi - mv);
    const ph = this.range(0, 6);
    const top = this.random() < 0.55 ? "pin" : "whisk";
    const low = this.random() < 0.5 ? 0 : 1;
    this.obs.push({ x, c, y: c, gap, mv, ph, top, low, done: false });
  }

  private hitboxes() {
    const { f } = this;
    const c = Math.cos(f.rot);
    const s = Math.sin(f.rot);
    return [
      [0, 78, 142],
      [-20, -150, 72],
    ].map(([a, b, r]) => [f.x + (a * c - b * s) * SPR, f.y + (a * s + b * c) * SPR, r * SPR]);
  }

  /** Maju satu langkah (1/120 detik). */
  step() {
    if (this.over) return;
    this.tick++;
    const { f } = this;
    const k = this.level();
    this.moved = lerp(TUNE.speed[0], TUNE.speed[1], k) * DT;
    this.scroll += this.moved;
    f.vy = Math.min(f.vy + TUNE.gravity * DT, TUNE.maxFall);
    f.y += f.vy * DT;
    if (f.y < 40) {
      f.y = 40;
      f.vy = Math.max(f.vy, 0);
    }
    f.rot += (clamp(0.06 + f.vy / 1500, -0.1, 0.36) - f.rot) * Math.min(1, DT * 9);
    if (this.scroll >= this.nextAt) {
      this.spawn(k, this.width + 60);
      this.nextAt = this.scroll + lerp(TUNE.spacing[0], TUNE.spacing[1], k);
    }
    const hits = this.hitboxes();
    const t = this.tick * DT;
    for (const o of this.obs) {
      o.x -= this.moved;
      o.y = o.c + Math.sin(t * 1.7 + o.ph) * o.mv;
      if (!o.done && o.x < f.x) {
        o.done = true;
        this.score++;
      }
      if (
        Math.abs(o.x - f.x) < 100 &&
        shapes(o).some((shape) => hits.some(([x, y, r]) => touch(x, y, r, shape)))
      ) {
        this.over = true;
        break;
      }
    }
    this.obs = this.obs.filter((o) => o.x > -80);
    if (f.y > FLOOR - 46) this.over = true;
  }
}

/** Baca catatan dari jaringan. Mengembalikan null kalau bentuknya tidak wajar. */
export function parseRunLog(value: unknown): RunLog | null {
  if (!value || typeof value !== "object") return null;
  const { taps, sizes } = value as Record<string, unknown>;
  if (!Array.isArray(taps) || !Array.isArray(sizes)) return null;
  if (!taps.length || taps.length > MAX_TAPS || !sizes.length || sizes.length > MAX_SIZES)
    return null;
  const ordered = (ticks: unknown[]) =>
    ticks.every(
      (n, i) =>
        Number.isInteger(n) &&
        (n as number) >= (i ? (ticks[i - 1] as number) : 0) &&
        (n as number) <= MAX_TICKS,
    );
  if (!ordered(taps) || taps[0] !== 0) return null;
  if (
    !sizes.every(
      (s) =>
        Array.isArray(s) &&
        s.length === 2 &&
        typeof s[1] === "number" &&
        s[1] >= MIN_WIDTH &&
        s[1] <= MAX_WIDTH,
    )
  )
    return null;
  if (!ordered(sizes.map((s) => s[0])) || sizes[0][0] !== 0) return null;
  return { taps, sizes } as RunLog;
}

/** Putar ulang satu permainan dari catatannya. */
export function replay(seed: number, log: RunLog) {
  const sim = new Sim(seed, log.sizes[0][1]);
  let tap = 0;
  let size = 1;
  while (!sim.over && sim.tick < MAX_TICKS) {
    while (size < log.sizes.length && log.sizes[size][0] === sim.tick)
      sim.resize(log.sizes[size++][1]);
    while (tap < log.taps.length && log.taps[tap] === sim.tick) {
      sim.boost();
      tap++;
    }
    sim.step();
  }
  return { score: sim.score, seconds: sim.tick / TICKS_PER_SECOND };
}
