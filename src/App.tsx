import { useEffect, useMemo, useRef, useState } from "react";
import { Engine, GameState, HudSnapshot } from "./game/engine";
import type { CarKind, WheelStyle, SpoilerStyle } from "./game/sprites";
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
import { StartScreen, Garage, Hud, Countdown, PauseOverlay, GameOverOverlay, TouchControls } from "./components/ui";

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
  const [showGarage, setShowGarage] = useState(false);
  const [carKind, setCarKind] = useState<CarKind>(() => (localStorage.getItem("rt_car_kind") as CarKind) || "sedan");
  const [wheelStyle, setWheelStyle] = useState<WheelStyle>(() => (localStorage.getItem("rt_wheel_style") as WheelStyle) || "standard");
  const [spoilerStyle, setSpoilerStyle] = useState<SpoilerStyle>(() => (localStorage.getItem("rt_spoiler_style") as SpoilerStyle) || "normal");
  const [playerColor, setPlayerColor] = useState(() => localStorage.getItem("rt_car_color") || "#d63b2f");
  const [engineLevel, setEngineLevel] = useState<number>(() => Math.min(3, Math.max(1, Number(localStorage.getItem("rt_engine_level")) || 1)));
  const [nitroLevel, setNitroLevel] = useState<number>(() => Math.min(3, Math.max(1, Number(localStorage.getItem("rt_nitro_level")) || 1)));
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
    eng.setPlayerCar(carKind, playerColor, wheelStyle, spoilerStyle, engineLevel, nitroLevel);
    return () => {
      eng.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setPlayerCar(carKind, playerColor, wheelStyle, spoilerStyle, engineLevel, nitroLevel);
    try {
      localStorage.setItem("rt_car_kind", carKind);
      localStorage.setItem("rt_car_color", playerColor);
      localStorage.setItem("rt_wheel_style", wheelStyle);
      localStorage.setItem("rt_spoiler_style", spoilerStyle);
      localStorage.setItem("rt_engine_level", String(engineLevel));
      localStorage.setItem("rt_nitro_level", String(nitroLevel));
    } catch {}
  }, [carKind, playerColor, wheelStyle, spoilerStyle, engineLevel, nitroLevel]);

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

      {state === "menu" && !showGarage && (
        <StartScreen
          best={best}
          scores={scores}
          isTouch={isTouch}
          onStart={() => engineRef.current?.start(false)}
          onGarage={() => setShowGarage(true)}
        />
      )}

      {state === "menu" && showGarage && (
        <Garage
          selectedColor={playerColor}
          onSelectColor={setPlayerColor}
          carKind={carKind}
          onCarKind={setCarKind}
          wheelStyle={wheelStyle}
          onWheelStyle={setWheelStyle}
          spoilerStyle={spoilerStyle}
          onSpoilerStyle={setSpoilerStyle}
          engineLevel={engineLevel}
          onEngineLevel={setEngineLevel}
          nitroLevel={nitroLevel}
          onNitroLevel={setNitroLevel}
          onBack={() => setShowGarage(false)}
        />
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
