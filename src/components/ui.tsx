import type { CarKind, WheelStyle, SpoilerStyle } from "../game/sprites";
import React from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Home,
  Volume2,
  VolumeX,
  Trophy,
  Heart,
  Coins,
  ChevronLeft,
  ChevronRight,
  ArrowDown,
  Megaphone,
  Save,
  Zap,
} from "lucide-react";
import type { ScoreEntry } from "../game/storage";

/* ------------------------------ score table ------------------------------ */

export function ScoreTable({ scores, highlight }: { scores: ScoreEntry[]; highlight: number }) {
  if (scores.length === 0) {
    return <div className="py-3 text-center text-xs text-slate-500">No scores yet — be the first on the track!</div>;
  }
  const rankCls = [
    "bg-amber-400 text-black",
    "bg-slate-300 text-black",
    "bg-orange-700 text-white",
    "bg-slate-700 text-slate-300",
    "bg-slate-700 text-slate-300",
  ];
  return (
    <div className="flex flex-col gap-1">
      {scores.map((s, i) => (
        <div
          key={`${s.score}-${i}`}
          className={`flex items-center gap-3 rounded-lg px-2.5 py-1.5 ${
            i === highlight ? "anim-blink border border-red-400/50 bg-red-500/20" : "bg-slate-800/40"
          }`}
        >
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${rankCls[i] ?? rankCls[4]}`}
          >
            {i + 1}
          </span>
          <span className="flex-1 truncate text-sm tracking-wider text-slate-200">{s.name}</span>
          <span className="text-[10px] text-amber-200/70">◉ {s.coins}</span>
          <span className="w-14 text-right text-sm tabular-nums text-amber-300">{s.score}</span>
          <span className="w-10 text-right text-[10px] text-slate-500">{s.date}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ start screen ------------------------------ */

export function StartScreen({
  best,
  scores,
  isTouch,
  onStart,
  onGarage,
}: {
  best: number;
  scores: ScoreEntry[];
  isTouch: boolean;
  onStart: () => void;
  onGarage: () => void;
}) {
  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="pointer-events-none flex min-h-full flex-col items-center justify-center gap-4 p-5 sm:gap-5">
        <div className="anim-pop flex flex-col items-center gap-1 text-center">
          <div className="mb-1 text-[10px] tracking-[0.4em] text-red-400/90 sm:text-xs">PREMIUM OPEN WORLD</div>
          <h1 className="font-display text-5xl leading-none sm:text-7xl">
            <span className="text-glow-red bg-gradient-to-b from-amber-200 via-red-400 to-red-600 bg-clip-text text-transparent">
              WINTER
            </span>
            <span className="text-glow-white mt-1 block text-slate-100">CAR SIMULATOR</span>
          </h1>
          <p className="mt-3 max-w-[280px] text-[11px] leading-relaxed text-slate-400 sm:text-sm">
            Drive, explore the open world, upgrade your cars and become the highway legend!
          </p>
        </div>

        {best > 0 && (
          <div className="anim-rise flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1.5 text-sm text-amber-300">
            <Trophy size={15} />
            <span className="tracking-wider">BEST SCORE: {best}</span>
          </div>
        )}

        <button
          onClick={(e) => {
            onStart();
            e.currentTarget.blur();
          }}
          className="btn-primary anim-glow pointer-events-auto text-2xl"
        >
          <Play size={24} className="fill-white" />
          GO!
        </button>

        <button
          onClick={onGarage}
          className="pointer-events-auto rounded-xl border border-amber-400/50 bg-slate-900/90 px-8 py-3 text-sm font-bold tracking-[0.25em] text-amber-300"
        >
          GARAGE
        </button>

        <div className="anim-rise flex flex-col items-center gap-1.5 text-[10px] text-slate-400 sm:text-xs">
          {isTouch ? (
            <div className="flex items-center gap-2">
              <span className="kbd"><ChevronLeft size={12} /></span>
              <span className="kbd"><ChevronRight size={12} /></span>
              <span className="ml-1">STEER</span>
              <span className="kbd ml-2"><ArrowDown size={12} /></span>
              <span className="ml-1">BRAKE</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="kbd">←</span>
              <span className="kbd">→</span>
              <span className="ml-1">STEER</span>
              <span className="kbd ml-2">↓</span>
              <span className="ml-1">BRAKE</span>
              <span className="kbd ml-2">P</span>
              <span className="ml-1">PAUSE</span>
              <span className="kbd ml-2">R</span>
              <span className="ml-1">RESTART</span>
            </div>
          )}
        </div>

        {scores.length > 0 && (
          <div className="panel anim-rise w-full max-w-xs p-3">
            <div className="mb-2 flex items-center gap-2 text-[10px] tracking-[0.3em] text-slate-400">
              <Trophy size={12} className="text-amber-400" />
              LEADERBOARD
            </div>
            <ScoreTable scores={scores} highlight={-1} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ garage screen ------------------------------ */
export function Garage({
  selectedColor, onSelectColor, carKind, onCarKind,
  wheelStyle, onWheelStyle, spoilerStyle, onSpoilerStyle,
  engineLevel, onEngineLevel, nitroLevel, onNitroLevel, onBack,
}: {
  selectedColor: string;
  onSelectColor: (v: string) => void;
  carKind: CarKind;
  onCarKind: (v: CarKind) => void;
  wheelStyle: WheelStyle;
  onWheelStyle: (v: WheelStyle) => void;
  spoilerStyle: SpoilerStyle;
  onSpoilerStyle: (v: SpoilerStyle) => void;
  engineLevel: number;
  onEngineLevel: (v: number) => void;
  nitroLevel: number;
  onNitroLevel: (v: number) => void;
  onBack: () => void;
}) {
  const colors = [
    { name: "SPORT RED", value: "#d63b2f" },
    { name: "OCEAN BLUE", value: "#2563eb" },
    { name: "RACING GREEN", value: "#16a34a" },
    { name: "GOLD", value: "#eab308" },
    { name: "MIDNIGHT BLACK", value: "#252a34" },
    { name: "PEARL WHITE", value: "#e5e7eb" },
  ];
  const section = "w-full max-w-md rounded-xl border border-slate-700 bg-slate-900/90 p-3";
  const btn = (active: boolean) =>
    "pointer-events-auto rounded-lg border px-2 py-3 text-xs font-black " +
    (active ? "border-amber-300 bg-amber-300/20 text-amber-200" : "border-slate-600 bg-slate-800 text-white");

  return (
    <div className="absolute inset-0 flex flex-col items-center gap-4 overflow-y-auto bg-[#0a1120]/[.97] p-4 pb-8 text-white">
      <h1 className="mt-3 text-3xl font-black tracking-widest text-amber-300">CAR GARAGE</h1>

      <section className={section}>
        <p className="mb-3 text-xs font-black text-slate-300">CAR MODEL</p>
        <div className="grid grid-cols-3 gap-2">
          {(["sedan", "niva", "truck"] as CarKind[]).map(v =>
            <button key={v} onClick={() => onCarKind(v)} className={btn(carKind === v)}>{v.toUpperCase()}</button>
          )}
        </div>
      </section>

      <section className={section}>
        <p className="mb-3 text-xs font-black text-slate-300">PAINT COLOUR</p>
        <div className="grid grid-cols-3 gap-2">
          {colors.map(c => (
            <button key={c.value} onClick={() => onSelectColor(c.value)} className={btn(selectedColor === c.value)}>
              <span className="mx-auto mb-2 block h-8 w-8 rounded-full border-2 border-white/40" style={{backgroundColor:c.value}} />
              {c.name}
            </button>
          ))}
        </div>
      </section>

      <section className={section}>
        <p className="mb-3 text-xs font-black text-slate-300">ALLOY WHEELS</p>
        <div className="grid grid-cols-3 gap-2">
          {([{v:"standard",n:"STANDARD"},{v:"sport",n:"SPORT"},{v:"premium",n:"PREMIUM"}] as {v:WheelStyle;n:string}[]).map(x =>
            <button key={x.v} onClick={() => onWheelStyle(x.v)} className={btn(wheelStyle === x.v)}>{x.n}</button>
          )}
        </div>
      </section>

      <section className={section}>
        <p className="mb-3 text-xs font-black text-slate-300">REAR SPOILER</p>
        <div className="grid grid-cols-3 gap-2">
          {([{v:"normal",n:"NORMAL"},{v:"racing",n:"RACING"},{v:"gt",n:"GT"}] as {v:SpoilerStyle;n:string}[]).map(x =>
            <button key={x.v} onClick={() => onSpoilerStyle(x.v)} className={btn(spoilerStyle === x.v)}>{x.n}</button>
          )}
        </div>
      </section>

      <section className={section}>
        <p className="mb-3 text-xs font-black text-slate-300">ENGINE UPGRADE — LEVEL {engineLevel}</p>
        <div className="grid grid-cols-3 gap-2">
          {[1,2,3].map(v =>
            <button key={v} onClick={() => onEngineLevel(v)} className={btn(engineLevel === v)}>
              LEVEL {v}{v === 2 ? " +8%" : v === 3 ? " +16%" : ""}
            </button>
          )}
        </div>
        <p className="mt-2 text-[10px] text-slate-400">Higher level increases driving speed.</p>
      </section>

      <section className={section}>
        <p className="mb-3 text-xs font-black text-slate-300">NITRO UPGRADE — LEVEL {nitroLevel}</p>
        <div className="grid grid-cols-3 gap-2">
          {[1,2,3].map(v =>
            <button key={v} onClick={() => onNitroLevel(v)} className={btn(nitroLevel === v)}>
              LEVEL {v}{v === 2 ? " BOOST" : v === 3 ? " PRO" : ""}
            </button>
          )}
        </div>
        <p className="mt-2 text-[10px] text-slate-400">Stronger boost and faster recharge.</p>
      </section>

      <button onClick={onBack} className="pointer-events-auto mb-3 rounded-xl bg-red-600 px-12 py-3 font-black tracking-widest">
        SAVE & BACK
      </button>
    </div>
  );
}

/* ------------------------------ HUD ------------------------------ */

export function Hud({
  hud,
  muted,
  onPause,
  onMute,
}: {
  hud: { score: number; coins: number; mult: number; health: number; speedKmh: number; distanceM: number; nitro: number };
  muted: boolean;
  onPause: () => void;
  onMute: () => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="panel px-4 py-2">
          <div className="text-[9px] tracking-[0.3em] text-slate-400">SCORE</div>
          <div className="text-2xl leading-none tabular-nums text-amber-300">{hud.score}</div>
          <div className="mt-0.5 text-[10px] tabular-nums text-slate-500">{hud.distanceM} m</div>
        </div>
        <div className="flex gap-1.5 pt-1.5">
          {[0, 1, 2].map((i) => (
            <Heart
              key={i}
              size={22}
              className={
                i < hud.health
                  ? "fill-red-500 text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.8)]"
                  : "text-slate-700"
              }
            />
          ))}
        </div>
        <div className="flex gap-2">
          <button
            className="btn-icon"
            onClick={(e) => {
              onMute();
              e.currentTarget.blur();
            }}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button
            className="btn-icon"
            onClick={(e) => {
              onPause();
              e.currentTarget.blur();
            }}
          >
            <Pause size={18} />
          </button>
        </div>
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="panel flex items-center gap-2.5 px-4 py-2">
          <Coins size={19} className="text-amber-400" />
          <span className="text-lg tabular-nums text-slate-100">{hud.coins}</span>
          {hud.mult > 1 && <span className="anim-blink text-sm text-cyan-300">×{hud.mult}</span>}
        </div>
        <div className="panel min-w-24 flex-1 px-2 py-2">
          <div className="mb-1 flex items-center justify-center gap-1 text-[9px] font-black tracking-widest text-cyan-300">
            <Zap size={12} /> NITRO
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-700">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-300 shadow-[0_0_8px_#38bdf8]"
              style={{ width: `${hud.nitro}%` }}
            />
          </div>
        </div>
        <div className="panel px-4 py-2 text-right">
          <span className="text-2xl tabular-nums text-slate-100">{hud.speedKmh}</span>
          <span className="ml-1 text-[10px] text-slate-400">km/h</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ countdown ------------------------------ */

export function Countdown({ value }: { value: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div
        key={value}
        className={`anim-cd font-display ${
          value === "GO!" ? "text-glow-white text-6xl text-green-400 sm:text-7xl" : "text-glow-white text-8xl text-white sm:text-9xl"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

/* ------------------------------ pause ------------------------------ */

export function PauseOverlay({
  onResume,
  onRestart,
  onMenu,
}: {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="panel anim-pop flex w-full max-w-xs flex-col items-stretch gap-3 p-5">
        <h2 className="font-display text-glow-white mb-1 text-center text-4xl text-slate-100">PAUSED</h2>
        <button
          className="btn-primary w-full"
          onClick={(e) => {
            onResume();
            e.currentTarget.blur();
          }}
        >
          <Play size={19} className="fill-white" /> RESUME
        </button>
        <button
          className="btn-ghost w-full"
          onClick={(e) => {
            onRestart();
            e.currentTarget.blur();
          }}
        >
          <RotateCcw size={17} /> RESTART
        </button>
        <button
          className="btn-ghost w-full"
          onClick={(e) => {
            onMenu();
            e.currentTarget.blur();
          }}
        >
          <Home size={17} /> MAIN MENU
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ game over ------------------------------ */

export function GameOverOverlay({
  info,
  scores,
  highlight,
  qualifies,
  saved,
  isBest,
  name,
  setName,
  onSave,
  onRestart,
  onMenu,
}: {
  info: { score: number; coins: number; distanceM: number };
  scores: ScoreEntry[];
  highlight: number;
  qualifies: boolean;
  saved: boolean;
  isBest: boolean;
  name: string;
  setName: (n: string) => void;
  onSave: () => void;
  onRestart: () => void;
  onMenu: () => void;
}) {
  return (
    <div className="absolute inset-0 overflow-y-auto bg-black/45 backdrop-blur-[2px]">
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="panel anim-pop flex w-full max-w-sm flex-col gap-3.5 p-5">
          <h2 className="font-display text-glow-red anim-shake text-center text-4xl text-red-500">CRASHED!</h2>
          {isBest && (
            <div className="anim-blink -mt-1 text-center text-sm tracking-[0.25em] text-amber-300">
              ★ NEW RECORD! ★
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-800/60 px-2 py-2.5">
              <div className="text-[9px] tracking-[0.2em] text-slate-400">SCORE</div>
              <div className="text-xl tabular-nums text-amber-300">{info.score}</div>
            </div>
            <div className="rounded-xl bg-slate-800/60 px-2 py-2.5">
              <div className="text-[9px] tracking-[0.2em] text-slate-400">DISTANCE</div>
              <div className="text-xl tabular-nums text-slate-100">{info.distanceM}</div>
            </div>
            <div className="rounded-xl bg-slate-800/60 px-2 py-2.5">
              <div className="text-[9px] tracking-[0.2em] text-slate-400">COINS</div>
              <div className="text-xl tabular-nums text-amber-200">{info.coins}</div>
            </div>
          </div>

          {qualifies && !saved && (
            <div className="flex gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value.toUpperCase().slice(0, 10))}
                maxLength={10}
                className="font-display min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-900/80 px-3 py-2.5 tracking-widest text-slate-100 outline-none focus:border-red-400"
                placeholder="NAME"
              />
              <button
                className="btn-ghost shrink-0 px-4 py-2.5 text-xs"
                onClick={(e) => {
                  onSave();
                  e.currentTarget.blur();
                }}
              >
                <Save size={15} /> SAVE
              </button>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center gap-2 text-[10px] tracking-[0.3em] text-slate-400">
              <Trophy size={12} className="text-amber-400" />
              LEADERBOARD
            </div>
            <ScoreTable scores={scores} highlight={highlight} />
          </div>

          <div className="mt-1 flex gap-2">
            <button
              className="btn-primary flex-1"
              onClick={(e) => {
                onRestart();
                e.currentTarget.blur();
              }}
            >
              <RotateCcw size={18} /> PLAY AGAIN
            </button>
            <button
              className="btn-ghost px-4"
              onClick={(e) => {
                onMenu();
                e.currentTarget.blur();
              }}
            >
              <Home size={17} />
            </button>
          </div>
          <div className="-mt-1 text-center text-[10px] text-slate-500">R — QUICK RESTART</div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ touch controls ------------------------------ */

type TouchCtrl = "left" | "right" | "brake" | "accelerate" | "horn" | "nitro";


export function TouchControls({ onPress }: { onPress: (c: TouchCtrl, down: boolean) => void }) {
  const [wheelRotation, setWheelRotation] = React.useState(0);
  const lastX = React.useRef(0);
  const rotation = React.useRef(0);

  const returnFrame = React.useRef<number | null>(null);

  const releaseWheel = () => {
    onPress("left", false);
    onPress("right", false);

    if (returnFrame.current !== null) {
      cancelAnimationFrame(returnFrame.current);
    }

    const animateReturn = () => {
      rotation.current *= 0.82;

      if (Math.abs(rotation.current) < 0.6) {
        rotation.current = 0;
        setWheelRotation(0);
        returnFrame.current = null;
        return;
      }

      setWheelRotation(rotation.current);
      returnFrame.current = requestAnimationFrame(animateReturn);
    };

    returnFrame.current = requestAnimationFrame(animateReturn);
  };

  const wheelMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const dx = e.clientX - lastX.current;
    lastX.current = e.clientX;

    rotation.current = Math.max(-180, Math.min(180,
      rotation.current - dx * 0.8));
    setWheelRotation(rotation.current);

    onPress("left", rotation.current > 12);
    onPress("right", rotation.current < -12);
  };

  const bind = (ctrl: TouchCtrl) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onPress(ctrl, true);
    },
    onPointerUp: () => onPress(ctrl, false),
    onPointerCancel: () => onPress(ctrl, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-2 pb-4">
      <div className="pointer-events-auto flex flex-col items-center">
        <div
          className="flex h-28 w-28 sm:h-36 sm:w-36 touch-none items-center justify-center rounded-full"
          onPointerDown={(e) => {
            e.preventDefault();

            if (returnFrame.current !== null) {
              cancelAnimationFrame(returnFrame.current);
              returnFrame.current = null;
            }

            lastX.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={wheelMove}
          onPointerUp={releaseWheel}
          onPointerCancel={releaseWheel}
          onContextMenu={(e) => e.preventDefault()}
        >
          <svg viewBox="0 0 140 140" className="h-full w-full drop-shadow-2xl" style={{ transform: `rotate(${wheelRotation}deg)`, transition: "transform 35ms linear" }}>
  <defs>
    <linearGradient id="amgRim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#64748b"/>
      <stop offset="25%" stopColor="#080b10"/>
      <stop offset="55%" stopColor="#252b35"/>
      <stop offset="100%" stopColor="#020407"/>
    </linearGradient>
    <linearGradient id="amgMetal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#f8fafc"/>
      <stop offset="50%" stopColor="#64748b"/>
      <stop offset="100%" stopColor="#cbd5e1"/>
    </linearGradient>
    <radialGradient id="amgHub">
      <stop offset="0%" stopColor="#374151"/>
      <stop offset="75%" stopColor="#111827"/>
      <stop offset="100%" stopColor="#030712"/>
    </radialGradient>
  </defs>

  <circle cx="70" cy="70" r="62" fill="none" stroke="#05070a" strokeWidth="17"/>
  <circle cx="70" cy="70" r="61" fill="none" stroke="url(#amgRim)" strokeWidth="12"/>
  <circle cx="70" cy="70" r="54" fill="none" stroke="#94a3b8" strokeWidth="1.5"/>
  <path d="M27 34 Q18 70 31 99" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="3 3"/>
  <path d="M113 34 Q122 70 109 99" fill="none" stroke="#dc2626" strokeWidth="2" strokeDasharray="3 3"/>

  <path d="M65 67 L58 23 Q70 17 82 23 L75 67 Z" fill="url(#amgMetal)" stroke="#111827" strokeWidth="2"/>
  <path d="M65 73 L29 96 Q24 91 24 82 L59 65 Z" fill="url(#amgMetal)" stroke="#111827" strokeWidth="2"/>
  <path d="M75 73 L111 96 Q116 91 116 82 L81 65 Z" fill="url(#amgMetal)" stroke="#111827" strokeWidth="2"/>

  <circle cx="70" cy="70" r="25" fill="url(#amgHub)" stroke="#cbd5e1" strokeWidth="2"/>
  <circle cx="70" cy="70" r="19" fill="#111827" stroke="#475569" strokeWidth="1"/>

  <path d="M70 54 L70 83 M70 54 L58 77 M70 54 L82 77" fill="none" stroke="#e5e7eb" strokeWidth="2.5" strokeLinecap="round"/>
  <circle cx="70" cy="70" r="3" fill="#dc2626"/>

  <text x="70" y="94" textAnchor="middle" fontSize="7" fontWeight="900" letterSpacing="1.5" fill="#f8fafc">AMG</text>
  <circle cx="39" cy="70" r="3" fill="#dc2626"/>
  <circle cx="101" cy="70" r="3" fill="#dc2626"/>
</svg>
        </div>
        <span className="text-xs font-bold text-white">STEERING</span>
      </div>

      <div className="pointer-events-auto flex items-end gap-2">
        <div className="flex flex-col items-center gap-2">
          <button
            className="touch-btn h-10 w-10 sm:h-12 sm:w-12 rounded-full border border-amber-300 bg-slate-900/90 text-amber-300 shadow-lg"
            {...bind("horn")}
            aria-label="Horn"
          >
            <Megaphone size={22} />
          </button>

          <button
            className="flex h-20 w-16 sm:h-24 sm:w-20 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-red-300 bg-gradient-to-b from-slate-500 via-slate-800 to-black text-white shadow-lg transition-all duration-100 active:translate-y-2 active:scale-95 active:brightness-125"
            {...bind("brake")}
            aria-label="Brake"
          >
            <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl border border-red-300 bg-gradient-to-br from-red-400 to-red-900 shadow-inner" />
            <span className="text-xs font-black tracking-widest text-red-300">BRAKE</span>
          </button>
        </div>

        <button
          className="flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-cyan-200 bg-gradient-to-b from-cyan-400 via-blue-700 to-black text-white shadow-[0_0_18px_rgba(34,211,238,0.7)] animate-pulse transition-all duration-100 active:scale-90 active:brightness-150 active:shadow-[0_0_35px_rgba(34,211,238,1)]"
          {...bind("nitro")}
          aria-label="Nitro Boost"
        >
          <Zap size={25} className="fill-cyan-300 text-cyan-200" />
          <span className="text-[10px] font-black tracking-widest text-cyan-200">NITRO</span>
        </button>
        <button
          className="flex h-28 w-16 sm:h-32 sm:w-20 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-green-300 bg-gradient-to-b from-slate-400 via-slate-800 to-black text-white shadow-lg transition-all duration-100 active:translate-y-2 active:scale-95 active:brightness-125"
          {...bind("accelerate")}
          aria-label="Accelerator"
        >
          <div className="h-12 w-8 sm:h-16 sm:w-11 rounded-xl border border-green-300 bg-gradient-to-br from-green-400 to-green-900 shadow-inner" />
          <span className="text-xs font-black tracking-widest text-green-300">GAS</span>
        </button>
      </div>

    </div>
  );
}
