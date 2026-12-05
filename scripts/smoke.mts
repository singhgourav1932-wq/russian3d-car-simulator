// Headless smoke test: stubs DOM + canvas, pumps frames through the whole game loop.

const noop = () => {};

function makeCtx(): any {
  const t: any = {};
  return new Proxy(t, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return (..._args: any[]) => {
        if (prop === "createPattern") return {};
        if (prop === "createLinearGradient" || prop === "createRadialGradient")
          return { addColorStop: noop };
        if (prop === "measureText") return { width: 10 };
        if (prop === "getImageData") return { data: new Uint8ClampedArray(4) };
        return undefined;
      };
    },
    set(target, prop, v) {
      target[prop] = v;
      return true;
    },
  });
}

function makeCanvas(w = 800, h = 600): any {
  return {
    width: w,
    height: h,
    clientWidth: w,
    clientHeight: h,
    style: {},
    getContext: () => makeCtx(),
    getBoundingClientRect: () => ({ width: w, height: h, left: 0, top: 0 }),
    addEventListener: noop,
    removeEventListener: noop,
  };
}

const g = globalThis as any;
g.window = g;
g.devicePixelRatio = 2;
g.innerWidth = 800;
g.innerHeight = 600;
g.addEventListener = noop;
g.removeEventListener = noop;
let rafCb: any = null;
g.requestAnimationFrame = (f: any) => {
  rafCb = f;
  return 1;
};
g.cancelAnimationFrame = noop;
g.document = {
  hidden: false,
  createElement: () => makeCanvas(10, 10),
  addEventListener: noop,
  removeEventListener: noop,
};

const { Engine } = await import("../src/game/engine.ts");

const events: any[] = [];
const eng = new Engine(makeCanvas(800, 600) as any, { onEvent: (e) => events.push(e) });

let ts = 0;
function frames(n: number) {
  for (let i = 0; i < n; i++) {
    const cb = rafCb;
    rafCb = null;
    ts += 16.7;
    if (!cb) throw new Error("no rAF callback registered");
    cb(ts);
  }
}

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error("FAIL:", msg, "| state =", eng.state);
    process.exit(1);
  }
  console.log("ok:", msg);
}

frames(60);
assert(eng.state === "menu", "boots into menu");

eng.start(false);
frames(60);
assert(eng.state === "countdown", "countdown after start");
assert(events.some((e) => e.type === "countdown" && e.value === "3"), "countdown '3' emitted");

frames(150);
assert(eng.state === "playing", "playing after countdown");

// drive around for ~12s
for (let k = 0; k < 40; k++) {
  eng.setTouch("left", Math.random() < 0.4);
  eng.setTouch("right", Math.random() < 0.4);
  eng.setTouch("brake", Math.random() < 0.1);
  frames(18);
}
const lastHud = events.filter((e) => e.type === "hud").pop();
console.log("  hud:", lastHud.hud);
assert(lastHud.hud.score > 50, "score accumulates");
assert(lastHud.hud.speedKmh > 40, "speed climbs");

// force three fatal crashes
for (let c = 0; c < 3; c++) {
  eng["invT"] = 0;
  eng["health"] = 1;
  const d = eng["distance"];
  const center = eng["roadCenter"](d);
  const laneW = eng["roadW"] / 4;
  const lane = Math.max(0, Math.min(3, Math.round((eng["player"].x - center) / laneW + 1.5)));
  eng["traffic"].push({
    lane,
    worldY: d,
    speed: 0,
    kind: "sedan",
    color: "#8d9bb0",
    counted: true,
    prevSy: eng["playerY"] - 50,
    seed: 1,
  });
  frames(20);
}
assert(eng.state === "dying" || eng.state === "gameover", "crash leads to dying/gameover");
frames(120);
assert(eng.state === "gameover", "reaches gameover");
assert(events.some((e) => e.type === "gameover"), "gameover event emitted");

eng.start(true);
frames(90);
assert(eng.state === "playing", "instant restart works");

eng.horn();
eng.togglePause();
assert(eng.state === "paused", "pause works");
eng.resume();
assert(eng.state === "playing", "resume works");
eng.toggleMute();
eng.toMenu();
assert(eng.state === "menu", "back to menu");

// long soak: 60s of random play to shake out spawner errors
eng.start(false);
frames(200);
for (let k = 0; k < 120; k++) {
  eng.setTouch("left", Math.random() < 0.5);
  eng.setTouch("right", Math.random() < 0.5);
  frames(30);
  if (eng.state === "gameover") {
    eng.start(true);
    frames(90);
  }
}
console.log("SMOKE OK — no runtime errors across soak");
process.exit(0);
