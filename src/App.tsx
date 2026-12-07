import { useEffect, useMemo, useRef, useState } from "react";
import { Engine, GameState, HudSnapshot } from "./game/engine";
import {
  ScoreEntry,
  loadScores,
  addScore,
  qualifies,
  loadName,
  saveName,
  loadMuted,
  saveMuted,
} from "./game/storage";
import { StartScreen, Hud, Countdown, PauseOverlay, GameOverOverlay, TouchControls } from "./components/ui";
import type { CarKind, WheelStyle, SpoilerStyle } from "./game/sprites";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const [state, setState] = useState<GameState>("menu");
  const [hud, setHud] = useState<HudSnapshot>({ score: 0, coins: 0, mult: 1, health: 3, speedKmh: 0, distanceM: 0, nitro: 100 });
  const [cd, setCd] = useState<string | null>(null);
  const [over, setOver] = useState<{ score: number; coins: number; distanceM: number } | null>(null);
  const [scores, setScores] = useState<ScoreEntry[]>(() => loadScores());
  const [highlight, setHighlight] = useState(-1);
  const [saved, setSaved] = useState(false);
  const [name, setName] = useState(loadName);
  const [muted, setMuted] = useState(loadMuted());
  const [garageOpen, setGarageOpen] = useState(false);
  const [carKind, setCarKind] = useState<CarKind>(() => {
    try { return (localStorage.getItem("rt_car_kind") as CarKind) || "sedan"; }
    catch { return "sedan"; }
  });
  const [wheelStyle, setWheelStyle] = useState<WheelStyle>(() => {
    try { return (localStorage.getItem("rt_wheel_style") as WheelStyle) || "standard"; }
    catch { return "standard"; }
  });
  const [spoilerStyle, setSpoilerStyle] = useState<SpoilerStyle>(() => {
    try { return (localStorage.getItem("rt_spoiler_style") as SpoilerStyle) || "normal"; }
    catch { return "normal"; }
  });
  const [carColor, setCarColor] = useState(() => {
    try { return localStorage.getItem("rt_car_color") || "#d63b2f"; }
    catch { return "#d63b2f"; }
  });

  useEffect(() => {
    engineRef.current?.setPlayerCar(carKind, carColor, wheelStyle, spoilerStyle);
    try {
      localStorage.setItem("rt_car_kind", carKind);
      localStorage.setItem("rt_car_color", carColor);
      localStorage.setItem("rt_wheel_style", wheelStyle);
      localStorage.setItem("rt_spoiler_style", spoilerStyle);
    } catch {}
  }, [carKind, carColor, wheelStyle, spoilerStyle]);

  const isTouch = useMemo(
    () => typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0),
    []
  );

  useEffect(() => {
    if (!canvasRef.current) return;
    const eng = new Engine(canvasRef.current, {
      onEvent: (e) => {
        if (e.type === "state") setState(e.state);
        else if (e.type === "hud") setHud(e.hud);
        else if (e.type === "countdown") setCd(e.value);
        else if (e.type === "gameover") {
          setOver({ score: e.score, coins: e.coins, distanceM: e.distanceM });
          setSaved(false);
          setHighlight(-1);
        }
      },
    });
    eng.audio.applyMuted(loadMuted());
    engineRef.current = eng;
    return () => {
      eng.destroy();
      engineRef.current = null;
    };
  }, []);

  const best = scores.length > 0 ? scores[0].score : 0;
  const isBest = over !== null && over.score > 0 && over.score > best;
  const canQualify = over !== null && qualifies(scores, over.score);

  const handleSave = () => {
    if (!over) return;
    const entry: ScoreEntry = {
      name: name.trim() || "DRIVER",
      score: over.score,
      coins: over.coins,
      date: new Date().toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }),
    };
    const ns = addScore(scores, entry);
    setScores(ns);
    setHighlight(ns.indexOf(entry));
    saveName(entry.name);
    setSaved(true);
  };

  const handleMute = () => {
    const m = engineRef.current?.toggleMute();
    if (m !== undefined) {
      setMuted(m);
      saveMuted(m);
    }
  };

  const touchPress = (c: "left" | "right" | "brake" | "accelerate" | "horn" | "nitro", down: boolean) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (c === "horn") {
      if (down) eng.horn();
    } else {
      eng.setTouch(c, down);
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0a1120]" style={{ touchAction: "none" }}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {(state === "playing" || state === "countdown" || state === "paused") && (
        <Hud hud={hud} muted={muted} onPause={() => engineRef.current?.togglePause()} onMute={handleMute} />
      )}

      {state === "menu" && (
        <>
        <StartScreen best={best} scores={scores} isTouch={isTouch} onStart={() => engineRef.current?.start(false)} />
        {!garageOpen && (
          <button onClick={() => setGarageOpen(true)}
            className="pointer-events-auto absolute bottom-5 right-5 z-30 rounded-xl border border-amber-400/60 bg-slate-950/90 px-5 py-3 text-sm font-bold tracking-widest text-amber-300 shadow-lg">
            🚘 GARAGE
          </button>
          )}
        {garageOpen && (
          <div className="absolute inset-0 z-40 overflow-y-auto bg-[#080e1b]/[.98] p-4 text-white">
            <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-5 py-6">
              <div className="text-center">
                <div className="text-xs tracking-[0.45em] text-amber-400">PREMIUM COLLECTION</div>
                <h2 className="mt-2 text-4xl font-black tracking-wider">MY GARAGE</h2>
                <p className="mt-2 text-sm text-slate-400">Choose your ride and paint</p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(["sedan", "niva", "truck"] as CarKind[]).map((kind) => (
                  <button key={kind} onClick={() => setCarKind(kind)}
                    className={`rounded-xl border p-4 text-center font-bold uppercase ${carKind === kind ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-slate-700 bg-slate-900 text-slate-300"}`}>
                    <div className="mb-2 text-3xl">{kind === "sedan" ? "🏎️" : kind === "niva" ? "🚙" : "🚚"}</div>
                    {kind}
                    {carKind === kind && <div className="mt-1 text-[10px]">SELECTED</div>}
                  </button>
                ))}
              </div>
              <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
                <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
                  <div className="mb-3 text-center text-xs font-bold tracking-[0.3em] text-slate-300">ALLOY WHEELS</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(["standard", "sport", "premium"] as WheelStyle[]).map((style) => (
                      <button key={style} onClick={() => setWheelStyle(style)}
                        className={`rounded-xl border p-3 text-center text-xs font-bold uppercase ${wheelStyle === style ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-slate-700 bg-slate-950 text-slate-300"}`}>
                        <div className="mb-1 text-2xl">{style === "standard" ? "⚙️" : style === "sport" ? "🏁" : "💎"}</div>
                        {style}
                        {wheelStyle === style && <div className="mt-1 text-[9px]">SELECTED</div>}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-700 bg-slate-900/80 p-4">
                  <div className="mb-3 text-center text-xs font-bold tracking-[0.3em] text-slate-300">REAR SPOILER</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(["normal", "racing", "gt"] as SpoilerStyle[]).map((style) => (
                      <button key={style} onClick={() => setSpoilerStyle(style)}
                        className={`rounded-xl border p-3 text-center text-xs font-bold uppercase ${spoilerStyle === style ? "border-amber-400 bg-amber-400/15 text-amber-300" : "border-slate-700 bg-slate-950 text-slate-300"}`}>
                        <div className="mb-1 text-2xl">{style === "normal" ? "🚘" : style === "racing" ? "🏎️" : "🏁"}</div>
                        {style === "gt" ? "GT WING" : style}
                        {spoilerStyle === style && <div className="mt-1 text-[9px]">SELECTED</div>}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mb-4 text-center text-xs font-bold tracking-[0.3em] text-slate-300">BODY PAINT</div>
                <div className="flex flex-wrap justify-center gap-4">
                  {["#d63b2f","#1687e8","#16a36a","#f0c52e","#eeeeee","#242b38","#a34bd6","#ff791f"].map((color) => (
                    <button key={color} aria-label={"Select paint " + color}
                      onClick={() => setCarColor(color)}
                      className={`h-11 w-11 rounded-full border-4 ${carColor === color ? "scale-110 border-white ring-2 ring-amber-400" : "border-slate-600"}`}
                      style={{ backgroundColor: color }} />
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-center">
                <div className="text-xs tracking-widest text-slate-400">YOUR CURRENT CAR</div>
                <div className="mt-1 text-xl font-black uppercase">{carKind}</div>
                <div className="mt-2 flex items-center justify-center gap-2 text-xs text-slate-400">
                  PAINT <span className="inline-block h-4 w-4 rounded-full border border-white/50" style={{backgroundColor: carColor}} />
                  {carColor.toUpperCase()}
                </div>
              </div>
              <button onClick={() => { setGarageOpen(false); engineRef.current?.start(false); }}
                className="rounded-xl bg-gradient-to-r from-amber-400 to-red-500 py-4 text-xl font-black tracking-widest text-black shadow-lg">
                ▶ PLAY
              </button>
              <button onClick={() => setGarageOpen(false)}
                className="rounded-xl border border-slate-600 py-3 font-bold text-slate-300">
                BACK TO MENU
              </button>
            </div>
          </div>
        )}
        </>
      )}

      {cd !== null && <Countdown value={cd} />}

      {state === "paused" && (
        <PauseOverlay
          onResume={() => engineRef.current?.resume()}
          onRestart={() => engineRef.current?.restart()}
          onMenu={() => engineRef.current?.toMenu()}
        />
      )}

      {state === "gameover" && over && (
        <GameOverOverlay
          info={over}
          scores={scores}
          highlight={highlight}
          qualifies={canQualify}
          saved={saved}
          isBest={isBest}
          name={name}
          setName={setName}
          onSave={handleSave}
          onRestart={() => engineRef.current?.restart()}
          onMenu={() => engineRef.current?.toMenu()}
        />
      )}

      {isTouch && (state === "playing" || state === "countdown" || state === "dying") && (
        <TouchControls onPress={touchPress} />
      )}
    </div>
  );
}
