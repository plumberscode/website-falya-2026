import { type Art, BH, buildArt, CHK, drawBottle, oval, type Sprite, STRIP, TOPLEN } from "./art";
import {
  BW,
  clamp,
  FLOOR,
  flyerX,
  H,
  MAX_SIZES,
  MAX_TAPS,
  MAX_TICKS,
  MAX_WIDTH,
  MIN_WIDTH,
  type Obstacle,
  type RunLog,
  Sim,
  SPR,
  TICKS_PER_SECOND,
  TUNE,
} from "./sim";

/** Bagian browser dari "Falya Terbang": masukan, suara, efek, dan lukisan. Aturan mainnya di sim.ts. */

export type Phase = "ready" | "play" | "pause" | "fall" | "over";
export type Ticket = { ticket: string; seed: number };
export type RunResult = {
  score: number;
  best: number;
  record: boolean;
  /** null kalau permainan dimulai tanpa tiket server (mis. sedang offline). */
  ticket: string | null;
  log: RunLog;
};

type Options = {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  images: { falya: string; word: string };
  font: string;
  /** Ambil tiket untuk permainan yang baru dimulai, kalau sudah tersedia. */
  takeTicket: () => Ticket | null;
  /** Bolehkah ketukan di mana saja memulai permainan baru setelah kalah? */
  canTapToRestart: () => boolean;
  onPhase: (phase: Phase) => void;
  onOver: (result: RunResult) => void;
  onMuted: (muted: boolean) => void;
};

export type Game = { restart: () => void; toggleMute: () => void; destroy: () => void };

type Blob = { x: number; y: number; vx: number; vy: number; r: number; dead?: boolean };
type Stain = { x: number; r: number; dy?: number; big?: boolean };

const DT = 1 / TICKS_PER_SECOND;
/** Posisi botol terhadap pusat Falya, dalam piksel gambar Falya. */
const JET = { x: -192, y: 6, r: 0.2, s: 1.18 };
const NOZ = {
  x: JET.x - Math.sin(JET.r) * 198 * JET.s,
  y: JET.y + Math.cos(JET.r) * 198 * JET.s,
};
const CHEERS = ["Mantap!", "Gurih!", "Lumer!", "Juara!"];

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export const store = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Penyimpanan diblokir: game tetap jalan, hanya tidak diingat.
    }
  },
};

function createSound() {
  let ac: AudioContext | undefined;
  let noise: AudioBuffer | undefined;
  let muted = store.get("falya.mute") === "1";

  function hiss(dur: number, f0: number, f1: number, vol: number, q = 1) {
    if (muted || !ac || !noise) return;
    const n = ac.currentTime;
    const s = ac.createBufferSource();
    const b = ac.createBiquadFilter();
    const v = ac.createGain();
    s.buffer = noise;
    b.type = "bandpass";
    b.Q.value = q;
    b.frequency.setValueAtTime(f0, n);
    b.frequency.exponentialRampToValueAtTime(f1, n + dur);
    v.gain.setValueAtTime(vol, n);
    v.gain.exponentialRampToValueAtTime(0.001, n + dur);
    s.connect(b).connect(v).connect(ac.destination);
    s.start(n, Math.random() * 0.1, dur);
  }
  function tone(
    f0: number,
    f1: number,
    dur: number,
    vol: number,
    type: OscillatorType = "sine",
    at = 0,
  ) {
    if (muted || !ac) return;
    const n = ac.currentTime + at;
    const o = ac.createOscillator();
    const v = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, n);
    o.frequency.exponentialRampToValueAtTime(f1, n + dur);
    v.gain.setValueAtTime(vol, n);
    v.gain.exponentialRampToValueAtTime(0.001, n + dur);
    o.connect(v).connect(ac.destination);
    o.start(n);
    o.stop(n + dur);
  }

  return {
    /** Browser baru mengizinkan suara setelah sentuhan pertama. */
    wake() {
      if (!ac) {
        try {
          ac = new AudioContext();
          noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
          const d = noise.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        } catch {
          return;
        }
      }
      if (ac.state === "suspended") ac.resume().catch(() => {});
    },
    isMuted: () => muted,
    toggle() {
      muted = !muted;
      store.set("falya.mute", muted ? "1" : "0");
    },
    close() {
      ac?.close().catch(() => {});
    },
    jet() {
      hiss(0.17, 700, 2300, 0.32, 1.4);
      tone(150, 290, 0.11, 0.1);
    },
    point(score: number) {
      const b = [523, 587, 659, 784, 880][score % 5];
      tone(b, b, 0.16, 0.15, "triangle");
      tone(b * 1.5, b * 1.5, 0.2, 0.1, "triangle", 0.06);
    },
    hit() {
      tone(210, 60, 0.2, 0.4, "triangle");
      hiss(0.1, 900, 300, 0.4);
    },
    splat() {
      hiss(0.34, 1300, 160, 0.8, 0.7);
      tone(120, 45, 0.2, 0.3);
    },
    cheer() {
      [523, 659, 784, 1047].forEach((q, i) => tone(q, q, 0.2, 0.12, "triangle", 0.07 * i));
    },
  };
}

export function mountGame(options: Options): Game {
  const { stage, canvas, font } = options;
  const g = canvas.getContext("2d")!;
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const sfx = createSound();
  const abort = new AbortController();
  const { signal } = abort;

  const falya = new Image();
  falya.src = options.images.falya;
  const word = new Image();
  word.src = options.images.word;

  let W = 400;
  let S = 1;
  let art: Art | undefined;
  let phase: Phase = "ready";
  let t = 0;
  let overAt = 0;
  let scroll = 0;
  let shake = 0;
  let stop = 0;
  let bump = 0;
  let flash = 0;
  let best = Number(store.get("falya.best")) || 0;
  let blobs: Blob[] = [];
  let stains: Stain[] = [];
  let pops: { txt: string; a: number }[] = [];
  let sim: Sim | undefined;
  let ticket: Ticket | null = null;
  let log: RunLog = { taps: [], sizes: [] };
  /** Falya di layar. Selama main nilainya disalin dari sim. */
  const f = { x: 110, y: 330, vy: 0, rot: 0, jet: 0, sq: 0, down: false };

  function build() {
    const vw = innerWidth || 390;
    const vh = innerHeight || 700;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    S = canvas.height / H;
    W = clamp(canvas.width / S, MIN_WIDTH, MAX_WIDTH);
    f.x = flyerX(W);
    art = buildArt(S, word);
  }

  function setPhase(next: Phase) {
    phase = next;
    options.onPhase(next);
  }

  /* ---------- efek mayo ---------- */
  function nozzle(): [number, number] {
    const c = Math.cos(f.rot);
    const s = Math.sin(f.rot);
    const a = NOZ.x * SPR;
    const b = NOZ.y * SPR;
    return [f.x + a * c - b * s, f.y + a * s + b * c];
  }
  function squirt() {
    f.jet = 1;
    f.sq = 1;
    const [x, y] = nozzle();
    for (let i = 0; i < 11; i++)
      blobs.push({
        x: x + rnd(-2, 2),
        y: y + i * 1.5,
        vx: rnd(-75, -5),
        vy: rnd(230, 430) + f.vy * 0.1,
        r: rnd(2.6, 6),
      });
  }
  function burst(x: number, y: number, n: number, sp: number) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.3);
      const v = rnd(0.3, 1) * sp;
      blobs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.5, r: rnd(3, 8) });
    }
  }

  /* ---------- jalannya permainan ---------- */
  function boost() {
    if (!sim) return;
    if (log.taps.length < MAX_TAPS && sim.tick <= MAX_TICKS) log.taps.push(sim.tick);
    sim.boost();
    f.vy = sim.f.vy;
    squirt();
    sfx.jet();
  }
  function begin() {
    pops = [];
    stains = [];
    blobs = [];
    ticket = options.takeTicket();
    sim = new Sim(ticket?.seed ?? Math.floor(Math.random() * 2 ** 32), W);
    log = { taps: [], sizes: [[0, W]] };
    Object.assign(f, sim.f, { down: false });
    setPhase("play");
    boost();
  }
  function tap() {
    sfx.wake();
    if (!art) return;
    if (phase === "ready") begin();
    else if (phase === "play") boost();
    else if (phase === "pause") {
      setPhase("play");
      boost();
    } else if (phase === "over" && t - overAt > 0.6 && options.canTapToRestart()) begin();
  }
  function crash() {
    setPhase("fall");
    f.vy = Math.min(f.vy, -260);
    stop = 0.07;
    shake = 1;
    flash = 1;
    sfx.hit();
    burst(f.x, f.y, 14, 260);
    navigator.vibrate?.(40);
  }
  function land() {
    f.y = FLOOR - 40;
    f.vy = 0;
    f.rot = 1.45;
    f.down = true;
    f.sq = 1;
    pops = [];
    shake = Math.max(shake, 0.6);
    sfx.splat();
    burst(f.x, FLOOR - 12, 26, 330);
    stains.push({ x: f.x, r: 62, big: true });
    overAt = t;
    const score = sim?.score ?? 0;
    const record = score > best;
    if (record) {
      best = score;
      store.set("falya.best", String(best));
    }
    setPhase("over");
    options.onOver({ score, best, record, ticket: ticket?.ticket ?? null, log });
  }

  function step() {
    t += DT;
    f.jet = Math.max(0, f.jet - DT * 4.5);
    f.sq = Math.max(0, f.sq - DT * 5);
    bump = Math.max(0, bump - DT * 5);
    shake = Math.max(0, shake - DT * 3);
    flash = Math.max(0, flash - DT * 7);
    if (phase === "pause") return;
    if (stop > 0) {
      stop -= DT;
      return;
    }
    let moved = 0;
    if (phase === "ready") {
      moved = 90 * DT;
      f.y = 372 + Math.sin(t * 2.6) * 12;
      f.rot = 0.06;
      if (Math.sin(t * 2.6) > 0.97 && f.jet <= 0) squirt();
    } else if (phase === "play" && sim) {
      const before = sim.score;
      sim.step();
      moved = sim.moved;
      Object.assign(f, sim.f);
      if (sim.score > before) {
        bump = 1;
        if (sim.score % 10 === 0) {
          sfx.cheer();
          pops.push({ txt: CHEERS[(sim.score / 10 - 1) % 4], a: 0 });
          burst(f.x, f.y, 18, 240);
        } else sfx.point(sim.score);
      }
      if (sim.over) {
        crash();
        if (f.y > FLOOR - 46) {
          stop = 0;
          land();
        }
      }
    } else if (phase === "fall") {
      f.vy = Math.min(f.vy + TUNE.gravity * DT, 900);
      f.y += f.vy * DT;
      f.rot += DT * 7;
      if (f.y > FLOOR - 40 && f.vy > 0) land();
    }
    scroll += moved;
    for (const b of blobs) {
      b.vy += 1100 * DT;
      b.x += b.vx * DT - moved;
      b.y += b.vy * DT;
      if (b.y > FLOOR + 8) {
        b.dead = true;
        if (stains.length < 70) stains.push({ x: b.x, r: b.r * 1.7, dy: rnd(4, 40) });
      }
    }
    blobs = blobs.filter((b) => !b.dead);
    for (const s of stains) s.x -= moved;
    stains = stains.filter((s) => s.x > -80);
    for (const p of pops) p.a += DT;
    pops = pops.filter((p) => p.a < 1.1);
  }

  /* ---------- lukis ---------- */
  const put = (c: Sprite, x: number, y: number) => g.drawImage(c.image, x, y, c.w, c.h);

  function drawFalya() {
    g.save();
    g.translate(f.x, f.y);
    g.rotate(f.rot);
    const sq = f.down ? f.sq * 0.25 : f.sq * 0.06;
    g.scale(SPR * (1 - sq), SPR * (1 + sq));
    g.save();
    g.translate(JET.x, JET.y);
    g.rotate(JET.r);
    g.scale(JET.s, JET.s);
    drawBottle(g, f.sq, font);
    g.restore();
    g.drawImage(falya, -219, -317.5, 438, 635);
    if (f.down) {
      // mayo di kepala
      g.fillStyle = "#fff6d8";
      g.strokeStyle = "#d9c07c";
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(-120, -190);
      g.bezierCurveTo(-90, -340, 60, -350, 90, -215);
      g.bezierCurveTo(100, -150, 66, -150, 60, -196);
      g.bezierCurveTo(46, -240, 20, -90, -8, -170);
      g.bezierCurveTo(-24, -230, -44, -130, -66, -176);
      g.bezierCurveTo(-80, -205, -116, -130, -120, -190);
      g.fill();
      g.stroke();
    }
    g.restore();
  }
  /** Garis tepi dulu, lalu isi, supaya semua tetes menyatu. */
  function mayo(list: { x: number; y: number; r: number }[]) {
    for (const [e, c] of [
      [1.6, "#d0b264"],
      [0, "#fff8df"],
    ] as const) {
      g.fillStyle = c;
      g.beginPath();
      for (const b of list) {
        g.moveTo(b.x + b.r + e, b.y);
        g.arc(b.x, b.y, b.r + e, 0, 7);
      }
      g.fill();
    }
  }
  function text(s: string, x: number, y: number, size: number, fill: string) {
    g.font = `800 ${size}px ${font}`;
    g.textAlign = "center";
    g.lineJoin = "round";
    g.lineWidth = size * 0.2;
    g.strokeStyle = "#8f0f46";
    g.strokeText(s, x, y);
    g.fillStyle = fill;
    g.fillText(s, x, y);
  }
  function drawObstacle(o: Obstacle, a: Art) {
    const top = o.top === "pin" ? a.pin : a.whisk;
    put(top, o.x - top.w / 2, o.y - o.gap / 2 - TOPLEN);
    for (let y = o.y + o.gap / 2, i = o.low; y < FLOOR + 6; y += BH - 1, i++)
      put(i % 2 ? a.box : a.besek, o.x - BW / 2, y);
  }
  function draw() {
    if (!art) return;
    g.setTransform(S, 0, 0, S, 0, 0);
    if (shake && !calm) g.translate(Math.sin(t * 90) * 8 * shake, Math.cos(t * 77) * 6 * shake);
    for (let x = -((scroll * 0.3) % STRIP); x < W; x += STRIP) put(art.wall, x, 0);
    for (const o of sim?.obs ?? []) drawObstacle(o, art);
    for (let x = -(scroll % (CHK * 8)); x < W; x += CHK * 8) put(art.floor, x, FLOOR);
    for (const s of stains) {
      const rx = s.r * (s.big ? 1.25 : 1);
      const y = FLOOR + (s.dy ?? 14);
      oval(g, s.x, y + 1.5, rx + 1.5, s.r * 0.34 + 1.5, "#d0b264");
      oval(g, s.x, y, rx, s.r * 0.34, "#fff8df");
    }
    if (f.jet > 0 && !f.down) {
      const [x, y] = nozzle();
      const l = 46 * f.jet;
      mayo(
        Array.from({ length: 9 }, (_, i) => ({
          x: x - i * 0.9 + Math.sin(t * 60 + i) * 1.2,
          y: y + (i * l) / 9,
          r: 3 + i * 0.75 * f.jet,
        })),
      );
    }
    mayo(blobs);
    drawFalya();
    if (phase === "play" || phase === "fall")
      text(String(sim?.score ?? 0), W / 2, 104, 66 + bump * 14, "#fff");
    for (const p of pops) {
      g.globalAlpha = clamp((1.1 - p.a) * 3, 0, 1);
      text(p.txt, W / 2, 196 - p.a * 24, 44 * Math.min(1, 0.5 + p.a * 5), "#ffe07a");
      g.globalAlpha = 1;
    }
    if (flash && !calm) {
      g.fillStyle = `rgba(255,255,255,${flash * 0.55})`;
      g.fillRect(-20, -20, W + 40, H + 40);
    }
  }

  /* ---------- masukan dan putaran utama ---------- */
  const isControl = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest("button,a,input,label,form");

  stage.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary || isControl(e.target)) return;
      e.preventDefault();
      tap();
    },
    { signal },
  );
  addEventListener(
    "keydown",
    (e) => {
      if (!["Space", "ArrowUp", "KeyW", "Enter"].includes(e.code) || isControl(e.target)) return;
      e.preventDefault();
      if (!e.repeat) tap();
    },
    { signal },
  );
  stage.addEventListener(
    "contextmenu",
    (e) => {
      if (!isControl(e.target)) e.preventDefault();
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden && phase === "play") setPhase("pause");
    },
    { signal },
  );
  addEventListener(
    "resize",
    () => {
      const before = W;
      build();
      if (sim && W !== before) {
        if (!sim.over && sim.tick <= MAX_TICKS && log.sizes.length < MAX_SIZES)
          log.sizes.push([sim.tick, W]);
        sim.resize(W);
      }
      if (phase === "play") setPhase("pause");
    },
    { signal },
  );

  let raf = 0;
  let last = 0;
  let acc = 0;
  function frame(now: number) {
    acc += Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    while (acc >= DT) {
      step();
      acc -= DT;
    }
    draw();
    raf = requestAnimationFrame(frame);
  }
  options.onMuted(sfx.isMuted());
  Promise.all([falya.decode(), word.decode()])
    .catch(() => {})
    .then(() => {
      if (signal.aborted) return;
      build();
      raf = requestAnimationFrame(frame);
    });

  return {
    restart() {
      sfx.wake();
      if (phase === "over") begin();
    },
    toggleMute() {
      sfx.toggle();
      sfx.wake();
      options.onMuted(sfx.isMuted());
    },
    destroy() {
      abort.abort();
      cancelAnimationFrame(raf);
      sfx.close();
    },
  };
}
