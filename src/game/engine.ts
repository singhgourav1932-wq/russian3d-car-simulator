import { SoundEngine } from "./audio";
import {
  Sprite,
  CAR_DIMS,
  CarKind,
  WheelStyle,
  SpoilerStyle,
  carSprite,
  treeSprite,
  signSprite,
  houseSprite,
  haySprite,
  snowmanSprite,
  lampSprite,
  coinSprite,
  samovarSprite,
  medkitSprite,
  glowSprite,
  coneSprite,
  vignetteSprite,
  bgGradientSprite,
  noiseTile,
} from "./sprites";

export type GameState = "menu" | "countdown" | "playing" | "paused" | "dying" | "gameover";

export interface HudSnapshot {
  score: number;
  coins: number;
  mult: number;
  health: number;
  speedKmh: number;
  distanceM: number;
  nitro: number;
}

export type EngineEvent =
  | { type: "state"; state: GameState }
  | { type: "hud"; hud: HudSnapshot }
  | { type: "countdown"; value: string | null }
  | { type: "gameover"; score: number; coins: number; distanceM: number };

interface EngineOpts {
  onEvent: (e: EngineEvent) => void;
}

interface Traffic {
  lane: number;
  worldY: number;
  speed: number;
  kind: CarKind;
  color: string;
  counted: boolean;
  prevSy: number;
  seed: number;
}

interface Coin {
  worldY: number;
  off: number;
  phase: number;
  taken: boolean;
}

interface Pickup {
  worldY: number;
  off: number;
  kind: "samovar" | "medkit";
  phase: number;
  taken: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  add: boolean;
  grav: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
  size: number;
}

interface Skid {
  off: number;
  worldY: number;
  alpha: number;
}

type SceneryKind = "pine" | "birch" | "sign" | "house" | "hay" | "snowman" | "lamp" | "parked";

interface Scenery {
  worldY: number;
  side: -1 | 1;
  off: number;
  kind: SceneryKind;
  seed: number;
  scale: number;
}

interface Flake {
  x: number;
  y: number;
  z: number;
  drift: number;
}

const LANES = 4;
const METER_PX = 30;
const BASE_SPEED = 560;
const MAX_SPEED = 1060;
const RAMP_TIME = 95;
const STEER_SPEED = 700;
const STEER_ACCEL = 6000;
const PLAYER_COLOR = "#d63b2f";

const TRAFFIC_COLORS = ["#8d9bb0", "#b08d8d", "#8db09d", "#b0a58d", "#9d8db0", "#7a9aab"];
const SIGN_VARIANTS = 3;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export class Engine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onEvent: (e: EngineEvent) => void;
  readonly audio = new SoundEngine();

  private raf = 0;
  private lastTs = 0;
  private destroyed = false;

  state: GameState = "menu";
  private prevState: GameState = "playing";

  private w = 0;
  private h = 0;
  private dpr = 1;
  private S = 1;
  private roadW = 300;
  private playerY = 500;

  private time = 0;
  private distance = 0;
  private speed = 0;
  private elapsed = 0;
  private score = 0;
  private bonus = 0;
  private coins = 0;
  private combo = 0;
  private mult = 1;
  private health = 3;
  private invT = 0;
  private dieT = 0;
  private nextMilestone = 250;

  private player = { x: 0, vx: 0, angle: 0 };
  private input = { left: false, right: false, brake: false, accelerate: false, nitro: false };
  private nitroEnergy = 100;
  private engineLevel = 1;
  private nitroLevel = 1;
  private hornT = 0;

  private traffic: Traffic[] = [];
  private coinsArr: Coin[] = [];
  private pickups: Pickup[] = [];
  private parts: Particle[] = [];
  private popups: Popup[] = [];
  private skids: Skid[] = [];
  private scenery: Scenery[] = [];
  private flakes: Flake[] = [];

  private trauma = 0;

  private trafficIn = 500;
  private coinIn = 300;
  private wrenchT = 42;
  private nextSceneryY = 0;
  private lastSkidY = -999;
  private lastLaneSpawn: number[] = [-1e9, -1e9, -1e9, -1e9];

  private cdSeq: string[] = [];
  private cdT = 0;
  private cdStage = -1;

  private hudT = 0;
  private lastHud = "";

  private bg: Sprite | null = null;
  private vig: Sprite | null = null;
  private bgPattern: CanvasPattern | null = null;
  private roadL: { x: number; y: number }[] = [];
  private roadR: { x: number; y: number }[] = [];

  private sprCoin = coinSprite();
  private sprSamovar = samovarSprite();
  private sprMedkit = medkitSprite();
  private sprGlowWarm = glowSprite("255,205,122", 64);
  private sprGlowRed = glowSprite("255,90,77", 48);
  private sprGlowGold = glowSprite("255,214,110", 64);
  private sprGlowGreen = glowSprite("120,255,150", 48);
  private sprCone = coneSprite();
  private playerColor = PLAYER_COLOR;
  private sprPlayer = carSprite("player", this.playerColor);

  constructor(canvas: HTMLCanvasElement, opts: EngineOpts) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.onEvent = opts.onEvent;
    this.resize();
    this.reset();
    this.setState("menu");
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVis);
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onVis);
    this.audio.dispose();
  }

  /* ---------------------------- public API ---------------------------- */
  setPlayerCar(
    kind: CarKind,
    color: string,
    wheelStyle: WheelStyle = "standard",
    spoilerStyle: SpoilerStyle = "normal",
    engineLevel = 1,
    nitroLevel = 1
  ) {
    this.playerColor = color;
    this.engineLevel = Math.max(1, Math.min(3, engineLevel));
    this.nitroLevel = Math.max(1, Math.min(3, nitroLevel));
    this.sprPlayer = carSprite(kind, color, wheelStyle, spoilerStyle);
  }



  start(quick = false) {
    this.audio.unlock();
    this.reset();
    this.cdSeq = quick ? ["GO!"] : ["3", "2", "1", "GO!"];
    this.cdT = this.cdSeq.length * 0.75;
    this.cdStage = -1;
    this.setState("countdown");
    this.audio.setEngine(0.14);
    this.emit({ type: "countdown", value: null });
    this.emitHud(true);
  }

  restart() {
    this.start(true);
  }

  pause() {
    if (this.state !== "playing" && this.state !== "countdown") return;
    this.prevState = this.state;
    this.setState("paused");
    this.audio.engineOff();
  }

  resume() {
    if (this.state !== "paused") return;
    this.setState(this.prevState);
  }

  toMenu() {
    this.audio.engineOff();
    this.reset();
    this.setState("menu");
    this.emit({ type: "countdown", value: null });
    this.emitHud(true);
  }

  togglePause() {
    if (this.state === "paused") this.resume();
    else this.pause();
  }

  toggleMute(): boolean {
    this.audio.unlock();
    return this.audio.toggleMute();
  }

  setTouch(ctrl: "left" | "right" | "brake" | "accelerate" | "nitro", down: boolean) {
    this.input[ctrl] = down;
  }

  setPlayerColor(color: string) {
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) return;
    this.playerColor = color;
    this.sprPlayer = carSprite("player", color);
  }

  horn() {
    if (this.state !== "playing" || this.hornT > 0) return;
    this.hornT = 0.5;
    this.audio.unlock();
    this.audio.horn();
    this.popup(this.player.x, this.playerY - 66, "BEEP!", "#ffd166", 18);
  }

  /* ---------------------------- setup ---------------------------- */

  private onResize = () => this.resize();

  private onVis = () => {
    if (document.hidden && this.state === "playing") this.pause();
  };

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(320, rect.width || window.innerWidth);
    this.h = Math.max(420, rect.height || window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.S = clamp(Math.min(this.w, this.h) / 760, 0.72, 1.35);
    this.roadW = clamp(Math.min(this.w * 0.62, this.h * 0.52), 220, 470);
    this.playerY = this.h * 0.74;
    if (this.player.x === 0) this.player.x = this.roadCenter(0);
    this.bg = bgGradientSprite(this.w, this.h);
    this.vig = vignetteSprite(this.w, this.h);
    this.bgPattern = this.ctx.createPattern(noiseTile().c, "repeat");
    this.initFlakes();
  }

  private reset() {
    this.distance = 0;
    this.speed = 0;
    this.elapsed = 0;
    this.score = 0;
    this.bonus = 0;
    this.coins = 0;
    this.combo = 0;
    this.mult = 1;
    this.health = 3;
    this.invT = 0;
    this.dieT = 0;
    this.trauma = 0;
    this.nextMilestone = 250;
    this.player = { x: this.roadCenter(0), vx: 0, angle: 0 };
    this.input = { left: false, right: false, brake: false, accelerate: false, nitro: false };
    this.nitroEnergy = 100;
    this.traffic = [];
    this.coinsArr = [];
    this.pickups = [];
    this.parts = [];
    this.popups = [];
    this.skids = [];
    this.scenery = [];
    this.lastLaneSpawn = [-1e9, -1e9, -1e9, -1e9];
    this.trafficIn = 540 * this.S;
    this.coinIn = 240 * this.S;
    this.wrenchT = 42;
    this.lastSkidY = -999;
    this.nextSceneryY = this.playerY - this.h - 120;
    this.spawnScenery();
    this.hudT = 0;
    this.lastHud = "";
  }

  /* ---------------------------- input ---------------------------- */

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(k)) e.preventDefault();
    if (k === "ArrowLeft" || k === "a" || k === "A" || k === "ф" || k === "Ф") this.input.left = true;
    else if (k === "ArrowRight" || k === "d" || k === "D" || k === "в" || k === "В") this.input.right = true;
    else if (k === "ArrowDown" || k === "s" || k === "S" || k === "ы" || k === "Ы") this.input.brake = true;
    else if (k === "ArrowUp" || k === "w" || k === "W" || k === "ц" || k === "Ц") this.horn();
    else if (k === "p" || k === "P" || k === "Escape" || k === "з" || k === "З") this.togglePause();
    else if (k === "Enter") {
      if (this.state === "menu") this.start(false);
      else if (this.state === "gameover") this.start(true);
    } else if (k === "r" || k === "R" || k === "к" || k === "К") {
      if (this.state === "gameover" || this.state === "paused") this.start(true);
    } else if (k === "m" || k === "M" || k === "ь" || k === "Ь") this.toggleMute();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A" || k === "ф" || k === "Ф") this.input.left = false;
    else if (k === "ArrowRight" || k === "d" || k === "D" || k === "в" || k === "В") this.input.right = false;
    else if (k === "ArrowDown" || k === "s" || k === "S" || k === "ы" || k === "Ы") this.input.brake = false;
  };

  /* ---------------------------- loop ---------------------------- */

  private loop = (ts: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = ts / 1000;
    let dt = now - this.lastTs / 1000;
    this.lastTs = ts;
    dt = clamp(dt, 0.0001, 1 / 30);
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.update(dt);
    this.render();
  };

  private update(dt: number) {
    switch (this.state) {
      case "menu":
        this.updateMenu(dt);
        break;
      case "countdown":
        this.updateCountdown(dt);
        break;
      case "playing":
        this.updatePlaying(dt);
        break;
      case "dying":
        this.updateDying(dt);
        break;
      case "gameover":
        this.updateAmbient(dt);
        break;
      case "paused":
        break;
    }
  }

  private updateMenu(dt: number) {
    const target = 300 * this.S;
    this.speed += (target - this.speed) * Math.min(1, dt * 2);
    this.distance += this.speed * dt;
    // autopilot cruise
    const targetX = this.roadCenter(this.distance + 240 * this.S);
    const dx = targetX - this.player.x;
    const tvx = clamp(dx * 5, -STEER_SPEED * 0.55 * this.S, STEER_SPEED * 0.55 * this.S);
    this.player.vx += clamp(tvx - this.player.vx, -STEER_ACCEL * this.S * dt, STEER_ACCEL * this.S * dt);
    this.player.x += this.player.vx * dt;
    this.player.angle = clamp(this.player.vx * 0.0022, -0.35, 0.35);
    this.spawnScenery();
    this.updateAmbient(dt);
    this.audio.setEngine(0.07);
  }

  private updateCountdown(dt: number) {
    this.cdT -= dt;
    const total = this.cdSeq.length * 0.75;
    const stage = clamp(Math.floor((total - this.cdT) / 0.75), 0, this.cdSeq.length - 1);
    if (stage !== this.cdStage) {
      this.cdStage = stage;
      this.emit({ type: "countdown", value: this.cdSeq[stage] });
      this.audio.count(stage === this.cdSeq.length - 1);
    }
    this.audio.setEngine(0.12 + (total - this.cdT) * 0.08 + Math.sin(this.time * 22) * 0.02);
    this.updateAmbient(dt);
    if (this.cdT <= 0) {
      this.setState("playing");
      this.emit({ type: "countdown", value: null });
      this.emitHud(true);
    }
  }

  private updatePlaying(dt: number) {
    this.elapsed += dt;
    const diff = clamp(this.elapsed / RAMP_TIME, 0, 1);
    let target = (BASE_SPEED + (MAX_SPEED - BASE_SPEED) * diff) * this.S;
    target *= 1 + (this.engineLevel - 1) * 0.08;
    const center = this.roadCenter(this.distance);
    const off = Math.abs(this.player.x - center) > this.roadW / 2 - 10 * this.S;
    if (off) target *= 0.5;
    if (!this.input.accelerate) target *= 0.62;
    if (this.input.accelerate) target *= 1.15;
    if (this.input.brake) target *= 0.38;

    const usingNitro = this.input.nitro && this.nitroEnergy > 0 && !this.input.brake;
    if (usingNitro) {
      this.nitroEnergy = Math.max(0, this.nitroEnergy - (34 - (this.nitroLevel - 1) * 5) * dt);
      target *= 1.55 + (this.nitroLevel - 1) * 0.15;
      if (Math.random() < dt * 90) this.nitroFlame();
    } else {
      this.nitroEnergy = Math.min(100, this.nitroEnergy + (17 + (this.nitroLevel - 1) * 3) * dt);
    }

    if (this.invT > 0) this.invT -= dt;
    const rate = target > this.speed ? 1.5 : 2.6;
    this.speed += (target - this.speed) * Math.min(1, dt * rate);
    this.distance += this.speed * dt;

    // steering
    const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const tvx = steer * STEER_SPEED * this.S;
    this.player.vx += clamp(tvx - this.player.vx, -STEER_ACCEL * this.S * dt, STEER_ACCEL * this.S * dt);
    this.player.x += this.player.vx * dt;
    const lim = this.roadW / 2 + 90 * this.S;
    if (this.player.x < center - lim) {
      this.player.x = center - lim;
      this.player.vx = Math.max(0, this.player.vx);
    } else if (this.player.x > center + lim) {
      this.player.x = center + lim;
      this.player.vx = Math.min(0, this.player.vx);
    }
    this.player.angle = clamp(this.player.vx * 0.0022, -0.4, 0.4);

    // off-road rumble + spray
    if (off) {
      this.trauma = Math.min(0.4, this.trauma + dt * 0.6);
      if (Math.random() < dt * 26) this.spray(1.6);
      if (Math.random() < dt * 5) this.audio.scrape();
    } else if ((Math.abs(this.player.angle) > 0.18 || this.input.brake) && Math.random() < dt * 30) {
      this.spray(1);
    }
    if (Math.random() < dt * 7) this.exhaust();

    // skid marks
    if ((Math.abs(this.player.angle) > 0.2 || this.input.brake) && this.speed > 220) {
      if (this.distance - this.lastSkidY > 9 * this.S) {
        this.lastSkidY = this.distance;
        this.skids.push({ off: this.player.x - center, worldY: this.distance, alpha: 0.5 });
        if (this.skids.length > 260) this.skids.shift();
      }
    }

    // spawning
    this.trafficIn -= this.speed * dt;
    if (this.trafficIn <= 0) this.spawnTraffic(diff);
    this.coinIn -= this.speed * dt;
    if (this.coinIn <= 0) this.spawnCoins();
    this.wrenchT -= dt;
    if (this.wrenchT <= 0) {
      if (this.health < 3) this.spawnPickup("medkit");
      this.wrenchT = 34 + Math.random() * 22;
    }
    this.spawnScenery();

    // entities
    this.updateTraffic(dt);
    this.updateCoins(dt);
    this.updatePickups();

    // scoring
    const meters = Math.floor(this.distance / METER_PX);
    this.score = meters + this.bonus;
    if (meters >= this.nextMilestone) {
      this.popup(this.w / 2, this.h * 0.3, `${this.nextMilestone} m!`, "#ffffff", 30);
      this.audio.milestone();
      this.nextMilestone += 250;
    }

    this.audio.setEngine(0.22 + 0.78 * (this.speed / (MAX_SPEED * this.S)));
    if (this.hornT > 0) this.hornT -= dt;

    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.1;
      this.emitHud();
    }
    this.updateAmbient(dt);
  }

  private updateDying(dt: number) {
    this.dieT -= dt;
    const sdt = dt * 0.35;
    this.distance += this.speed * sdt;
    this.speed = Math.max(0, this.speed - 900 * this.S * sdt);
    this.player.angle += 7 * sdt;
    this.updateTraffic(sdt);
    this.updateCoins(sdt);
    this.updatePickups();
    if (Math.random() < dt * 24) {
      this.smoke(this.player.x + (Math.random() - 0.5) * 20 * this.S, this.playerY + (Math.random() - 0.5) * 20 * this.S);
    }
    this.updateAmbient(dt);
    if (this.dieT <= 0) {
      this.setState("gameover");
      this.audio.engineOff();
      this.audio.gameover();
      this.emit({
        type: "gameover",
        score: this.score,
        coins: this.coins,
        distanceM: Math.floor(this.distance / METER_PX),
      });
      this.emitHud(true);
    }
  }

  private updateAmbient(dt: number) {
    for (const f of this.flakes) {
      f.y += (30 + f.z * 120) * this.S * dt;
      f.x += (f.drift + Math.sin(this.time * 0.8 + f.y * 0.01) * 12) * this.S * dt;
      if (f.y > this.h + 4) {
        f.y = -4;
        f.x = Math.random() * this.w;
      }
      if (f.x < -4) f.x = this.w + 4;
      else if (f.x > this.w + 4) f.x = -4;
    }
    // particles (in-place compaction)
    let n = this.parts.length;
    for (let i = 0; i < n; i++) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        n--;
        this.parts[i] = this.parts[n];
        this.parts[n] = p;
        i--;
        continue;
      }
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.parts.length = n;
    // popups
    n = this.popups.length;
    for (let i = 0; i < n; i++) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= 36 * this.S * dt;
      if (p.life <= 0) {
        n--;
        this.popups[i] = this.popups[n];
        this.popups[n] = p;
        i--;
      }
    }
    this.popups.length = n;
    // skids fade
    for (let i = this.skids.length - 1; i >= 0; i--) {
      const s = this.skids[i];
      s.alpha -= dt * 0.12;
      if (s.alpha <= 0.02) this.skids.splice(i, 1);
    }
  }

  /* ---------------------------- spawning ---------------------------- */

  private laneOff(i: number) {
    return (i - (LANES - 1) / 2) * (this.roadW / LANES);
  }

  private spawnTraffic(diff: number) {
    const ahead = this.distance + this.playerY + 140 * this.S;
    const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    const minGap = (430 + diff * 120) * this.S;
    const lane = order.find((l) => ahead - this.lastLaneSpawn[l] > minGap);
    if (lane === undefined) {
      this.trafficIn = 120 * this.S;
      return;
    }
    const kinds: CarKind[] = ["sedan", "sedan", "sedan", "niva", "truck"];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
    const speed = (210 + Math.random() * 130 + diff * 70) * this.S;
    this.lastLaneSpawn[lane] = ahead;
    this.traffic.push({
      lane,
      worldY: ahead,
      speed,
      kind,
      color,
      counted: false,
      prevSy: -999,
      seed: Math.random() * 1000,
    });
    // sometimes a second car alongside, leaving a gap to thread
    if (Math.random() < 0.38) {
      const free = order.filter((l) => l !== lane && ahead - this.lastLaneSpawn[l] > minGap);
      if (free.length > 0) {
        const l2 = free[0];
        const wy = ahead + (Math.random() * 90 - 45) * this.S;
        this.lastLaneSpawn[l2] = wy;
        this.traffic.push({
          lane: l2,
          worldY: wy,
          speed: speed * (0.9 + Math.random() * 0.2),
          kind: "sedan",
          color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)],
          counted: false,
          prevSy: -999,
          seed: Math.random() * 1000,
        });
      }
    }
    this.trafficIn = (360 + Math.random() * 340) * this.S * (1.25 - 0.55 * diff);
  }

  private spawnCoins() {
    const base = this.distance + this.playerY + 130 * this.S;
    const lane = Math.floor(Math.random() * LANES);
    if (Math.random() < 0.5) {
      for (let i = 0; i < 6; i++) {
        this.coinsArr.push({
          worldY: base + i * 82 * this.S,
          off: this.laneOff(lane),
          phase: Math.random() * 6,
          taken: false,
        });
      }
      if (Math.random() < 0.12) {
        this.pickups.push({
          worldY: base + 3 * 82 * this.S,
          off: this.laneOff(lane),
          kind: "samovar",
          phase: 0,
          taken: false,
        });
      }
    } else {
      for (let i = 0; i < 7; i++) {
        this.coinsArr.push({
          worldY: base + i * 78 * this.S,
          off: Math.sin(i * 0.85) * this.roadW * 0.33,
          phase: Math.random() * 6,
          taken: false,
        });
      }
    }
    this.coinIn = (400 + Math.random() * 380) * this.S;
  }

  private spawnPickup(kind: "samovar" | "medkit") {
    const lane = Math.floor(Math.random() * LANES);
    this.pickups.push({
      worldY: this.distance + this.playerY + 160 * this.S,
      off: this.laneOff(lane),
      kind,
      phase: Math.random() * 6,
      taken: false,
    });
  }

  private spawnScenery() {
    while (this.nextSceneryY < this.distance + this.playerY + 240) {
      this.spawnRow(this.nextSceneryY);
      this.nextSceneryY += (70 + Math.random() * 60) * this.S;
    }
    const cutoff = this.distance + this.playerY - this.h - 260;
    while (this.scenery.length > 0 && this.scenery[0].worldY < cutoff) this.scenery.shift();
  }

  private spawnRow(worldY: number) {
    for (const side of [-1, 1] as const) {
      const count = Math.random() < 0.5 ? 1 : 2;
      for (let i = 0; i < count; i++) {
        const r = Math.random();
        let kind: SceneryKind;
        if (r < 0.42) kind = "pine";
        else if (r < 0.62) kind = "birch";
        else if (r < 0.7) kind = "lamp";
        else if (r < 0.76) kind = "sign";
        else if (r < 0.81) kind = "house";
        else if (r < 0.86) kind = "hay";
        else if (r < 0.9) kind = "snowman";
        else if (r < 0.95) kind = "parked";
        else kind = "pine";
        if (kind === "sign" && (side < 0 || Math.random() < 0.55)) kind = "pine";
        const off = (16 + Math.random() * 150) * this.S;
        this.scenery.push({
          worldY: worldY + (Math.random() * 46 - 23) * this.S,
          side,
          off,
          kind,
          seed: Math.floor(Math.random() * 10000),
          scale: 0.72 + Math.random() * 0.6,
        });
      }
    }
  }

  /* ---------------------------- entities ---------------------------- */

  private updateTraffic(dt: number) {
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      t.worldY += t.speed * dt;
      const sy = this.screenY(t.worldY);
      if (this.state === "playing" && !t.counted && t.prevSy !== -999 && ((t.prevSy < this.playerY && sy >= this.playerY) || (t.prevSy > this.playerY && sy <= this.playerY))) {
        t.counted = true;
        const dx = Math.abs(this.carX(t) - this.player.x);
        if (dx > 44 * this.S && dx < 128 * this.S) {
          this.bonus += 50;
          this.popup(this.player.x, this.playerY - 74, "CLOSE CALL! +50", "#ffd166", 20);
          this.audio.nearMiss();
          this.trauma = Math.min(1, this.trauma + 0.2);
        }
      }
      t.prevSy = sy;
      if (sy > this.h + 240) {
        this.traffic.splice(i, 1);
        continue;
      }
      if (this.state === "playing" && this.invT <= 0) {
        const cx = this.carX(t);
        const dims = CAR_DIMS[t.kind];
        const cw = dims.w * this.S * 0.84;
        const ch = dims.l * this.S * 0.84;
        if (Math.abs(cx - this.player.x) < (cw + 36 * this.S) / 2 && Math.abs(sy - this.playerY) < (ch + 78 * this.S) / 2) {
          this.crash(cx, sy);
        }
      }
    }
  }

  private updateCoins(dt: number) {
    for (let i = this.coinsArr.length - 1; i >= 0; i--) {
      const c = this.coinsArr[i];
      const sy = this.screenY(c.worldY);
      if (sy > this.h + 70 || c.taken) {
        this.coinsArr.splice(i, 1);
        continue;
      }
      if (this.state !== "playing") continue;
      const cx = this.roadCenter(c.worldY) + c.off;
      // magnet pull
      const rel = this.player.x - this.roadCenter(c.worldY);
      if (Math.abs(sy - this.playerY) < 90 * this.S && Math.abs(cx - this.player.x) < 90 * this.S) {
        c.off += (rel - c.off) * Math.min(1, dt * 9);
      }
      if (Math.abs(sy - this.playerY) < 36 * this.S && Math.abs(cx - this.player.x) < 34 * this.S) {
        c.taken = true;
        this.coins++;
        this.combo++;
        const nm = Math.min(1 + Math.floor(this.combo / 8), 5);
        if (nm > this.mult) {
          this.mult = nm;
          this.popup(this.player.x, this.playerY - 64, `STREAK ×${nm}`, "#7ee0ff", 24);
        }
        const val = 25 * this.mult;
        this.bonus += val;
        this.popup(cx, sy - 22, `+${val}`, "#ffd166", 15);
        this.audio.coin(this.combo);
        this.sparkle(cx, sy, "#ffd166", 9);
      }
    }
  }

  private updatePickups() {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      const sy = this.screenY(p.worldY);
      if (sy > this.h + 70 || p.taken) {
        this.pickups.splice(i, 1);
        continue;
      }
      if (this.state !== "playing") continue;
      const cx = this.roadCenter(p.worldY) + p.off;
      if (Math.abs(sy - this.playerY) < 38 * this.S && Math.abs(cx - this.player.x) < 36 * this.S) {
        p.taken = true;
        if (p.kind === "samovar") {
          this.bonus += 250;
          this.popup(cx, sy - 26, "BONUS! +250", "#ffca7a", 26);
          this.sparkle(cx, sy, "#ffca7a", 18);
          this.audio.samovar();
        } else {
          if (this.health < 3) {
            this.health++;
            this.popup(cx, sy - 26, "MEDKIT +1", "#7dff8a", 22);
            this.emitHud(true);
          } else {
            this.bonus += 100;
            this.popup(cx, sy - 26, "+100", "#7dff8a", 20);
          }
          this.sparkle(cx, sy, "#7dff8a", 12);
          this.audio.repair();
        }
      }
    }
  }

  private crash(cx: number, sy: number) {
    this.health--;
    this.combo = 0;
    this.mult = 1;
    this.invT = 1.6;
    this.speed = Math.min(this.speed, 240 * this.S);
    this.trauma = 1;
    this.audio.crash();
    this.burst(cx, sy);
    this.popup(this.player.x, this.playerY - 84, "CRASH!", "#ff5a4d", 34);
    this.player.vx = (this.player.x < cx ? -1 : 1) * 320 * this.S;
    this.emitHud(true);
    if (this.health <= 0) {
      this.dieT = 1.2;
      this.setState("dying");
      this.audio.setEngine(0.08);
      this.burst(this.player.x, this.playerY);
      this.trauma = 1;
    }
  }

  /* ---------------------------- particles ---------------------------- */

  private addPart(p: Particle) {
    if (this.parts.length > 260) this.parts.shift();
    this.parts.push(p);
  }

  private spray(power: number) {
    const a = this.player.angle;
    const bx = Math.sin(a);
    const by = Math.cos(a);
    for (const side of [-1, 1]) {
      this.addPart({
        x: this.player.x - bx * 30 * this.S + -Math.cos(a) * side * 13 * this.S,
        y: this.playerY - by * 30 * this.S - Math.sin(a) * side * 13 * this.S,
        vx: (Math.random() - 0.5) * 60 * this.S,
        vy: (40 + Math.random() * 70) * this.S * power,
        life: 0.3 + Math.random() * 0.25,
        max: 0.55,
        size: (2.5 + Math.random() * 3.5) * this.S,
        color: "rgba(224,233,245,0.75)",
        add: false,
        grav: 120,
      });
    }
  }

  private nitroFlame() {
    for (const side of [-1, 1]) {
      this.addPart({
        x: this.player.x + side * 11 * this.S,
        y: this.playerY + 43 * this.S,
        vx: (Math.random() - 0.5) * 22 * this.S,
        vy: (100 + Math.random() * 100) * this.S,
        life: 0.22 + Math.random() * 0.12,
        max: 0.34,
        size: (5 + Math.random() * 5) * this.S,
        color: Math.random() > 0.5 ? "#38bdf8" : "#a5f3fc",
        add: true,
        grav: 0,
      });
    }
  }

  private exhaust() {
    this.addPart({
      x: this.player.x + (Math.random() - 0.5) * 10 * this.S,
      y: this.playerY + 46 * this.S,
      vx: (Math.random() - 0.5) * 20 * this.S,
      vy: 30 * this.S,
      life: 0.5,
      max: 0.5,
      size: 3.5 * this.S,
      color: "rgba(160,170,185,0.4)",
      add: false,
      grav: -30,
    });
  }

  private smoke(x: number, y: number) {
    this.addPart({
      x,
      y,
      vx: (Math.random() - 0.5) * 30 * this.S,
      vy: (-30 - Math.random() * 40) * this.S,
      life: 0.9 + Math.random() * 0.6,
      max: 1.4,
      size: (6 + Math.random() * 6) * this.S,
      color: "rgba(90,98,112,0.5)",
      add: false,
      grav: -40,
    });
  }

  private sparkle(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (50 + Math.random() * 130) * this.S;
      this.addPart({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.3 + Math.random() * 0.25,
        max: 0.55,
        size: (1.6 + Math.random() * 2.4) * this.S,
        color,
        add: true,
        grav: 260 * this.S,
      });
    }
  }

  private burst(x: number, y: number) {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (80 + Math.random() * 260) * this.S;
      this.addPart({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.4,
        max: 0.75,
        size: (1.8 + Math.random() * 2.6) * this.S,
        color: Math.random() < 0.5 ? "#ffb347" : "#ff6a3d",
        add: true,
        grav: 420 * this.S,
      });
    }
    for (let i = 0; i < 8; i++) this.smoke(x + (Math.random() - 0.5) * 24 * this.S, y + (Math.random() - 0.5) * 24 * this.S);
  }

  private popup(x: number, y: number, text: string, color: string, size: number) {
    if (this.popups.length > 14) this.popups.shift();
    this.popups.push({ x, y, text, color, life: 1.1, max: 1.1, size });
  }

  /* ---------------------------- geometry ---------------------------- */

  private roadCenter(worldY: number) {
    return this.w / 2 + Math.sin(worldY * 0.0011) * this.w * 0.055 + Math.sin(worldY * 0.00043 + 1.3) * this.w * 0.042;
  }

  private screenY(worldY: number) {
    return this.playerY - (worldY - this.distance);
  }

  private carX(t: Traffic) {
    return this.roadCenter(t.worldY) + this.laneOff(t.lane);
  }

  private initFlakes() {
    const count = Math.round(clamp((this.w * this.h) / 11000, 60, 130));
    this.flakes = [];
    for (let i = 0; i < count; i++) {
      this.flakes.push({
        x: Math.random() * this.w,
        y: Math.random() * this.h,
        z: 0.3 + Math.random() * 0.7,
        drift: (Math.random() - 0.5) * 34,
      });
    }
  }

  /* ---------------------------- events ---------------------------- */

  private emit(e: EngineEvent) {
    this.onEvent(e);
  }

  private setState(s: GameState) {
    this.state = s;
    this.emit({ type: "state", state: s });
  }

  private emitHud(force = false) {
    const hud: HudSnapshot = {
      score: this.score,
      coins: this.coins,
      mult: this.mult,
      health: this.health,
      speedKmh: Math.round(this.speed * 0.12),
      distanceM: Math.floor(this.distance / METER_PX),
      nitro: Math.round(this.nitroEnergy),
    };
    const key = JSON.stringify(hud);
    if (force || key !== this.lastHud) {
      this.lastHud = key;
      this.emit({ type: "hud", hud });
    }
  }

  /* ---------------------------- render ---------------------------- */

  private render() {
    const g = this.ctx;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const shake = this.trauma * this.trauma * 16 * this.S;
    g.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);

    if (this.bg) g.drawImage(this.bg.c, -30, -30, this.w + 60, this.h + 60);
    if (this.bgPattern) {
      g.save();
      g.translate(0, (this.distance * 0.9) % 256);
      g.fillStyle = this.bgPattern;
      g.fillRect(-30, -286, this.w + 60, this.h + 572);
      g.restore();
    }

    this.drawScenery(g);
    this.drawRoad(g);
    this.drawSkids(g);
    this.drawCoins(g);
    this.drawPickups(g);
    this.drawTraffic(g);
    this.drawPlayer(g);
    this.drawParts(g);
    this.drawFlakes(g);
    this.drawSpeedLines(g);
    if (this.vig) g.drawImage(this.vig.c, -10, -10, this.w + 20, this.h + 20);
    this.drawPopups(g);
  }

  private scenerySprite(s: Scenery): Sprite {
    switch (s.kind) {
      case "pine":
        return treeSprite("pine", s.seed);
      case "birch":
        return treeSprite("birch", s.seed);
      case "sign":
        return signSprite(s.seed % SIGN_VARIANTS);
      case "house":
        return houseSprite(s.seed % 4);
      case "hay":
        return haySprite(s.seed % 4);
      case "snowman":
        return snowmanSprite();
      case "lamp":
        return lampSprite();
      case "parked":
        return carSprite("sedan", TRAFFIC_COLORS[s.seed % TRAFFIC_COLORS.length]);
    }
  }

  private drawScenery(g: CanvasRenderingContext2D) {
    for (const s of this.scenery) {
      const sy = this.screenY(s.worldY);
      if (sy < -150 || sy > this.h + 150) continue;
      const cx = this.roadCenter(s.worldY) + s.side * (this.roadW / 2 + s.off);
      const spr = this.scenerySprite(s);
      const sc = s.scale * this.S;
      g.save();
      g.translate(cx, sy);
      if (s.kind === "parked") g.rotate(s.side * Math.PI / 2 + Math.sin(s.seed) * 0.2);
      g.scale(sc, sc);
      g.drawImage(spr.c, -spr.w / 2, -spr.h / 2, spr.w, spr.h);
      g.restore();
    }
  }

  private drawRoad(g: CanvasRenderingContext2D) {
    const step = 14;
    const n = Math.ceil(this.h / step) + 3;
    while (this.roadL.length < n) {
      this.roadL.push({ x: 0, y: 0 });
      this.roadR.push({ x: 0, y: 0 });
    }
    const half = this.roadW / 2;
    for (let i = 0; i < n; i++) {
      const y = -30 + i * step;
      const wy = this.distance + this.playerY - y;
      const c = this.roadCenter(wy);
      this.roadL[i].x = c - half;
      this.roadL[i].y = y;
      this.roadR[i].x = c + half;
      this.roadR[i].y = y;
    }
    const sh = 26 * this.S;
    // snow shoulder
    g.beginPath();
    g.moveTo(this.roadL[0].x - sh, this.roadL[0].y);
    for (let i = 0; i < n; i++) g.lineTo(this.roadL[i].x - sh, this.roadL[i].y);
    for (let i = n - 1; i >= 0; i--) g.lineTo(this.roadR[i].x + sh, this.roadR[i].y);
    g.closePath();
    g.fillStyle = "#3d4e74";
    g.fill();
    // asphalt
    g.beginPath();
    g.moveTo(this.roadL[0].x, this.roadL[0].y);
    for (let i = 0; i < n; i++) g.lineTo(this.roadL[i].x, this.roadL[i].y);
    for (let i = n - 1; i >= 0; i--) g.lineTo(this.roadR[i].x, this.roadR[i].y);
    g.closePath();
    g.fillStyle = "#1e2739";
    g.fill();
    // edge lines
    g.strokeStyle = "rgba(219,230,247,0.85)";
    g.lineWidth = 3 * this.S;
    g.lineJoin = "round";
    g.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) g.moveTo(this.roadL[i].x, this.roadL[i].y);
      else g.lineTo(this.roadL[i].x, this.roadL[i].y);
    }
    g.stroke();
    g.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) g.moveTo(this.roadR[i].x, this.roadR[i].y);
      else g.lineTo(this.roadR[i].x, this.roadR[i].y);
    }
    g.stroke();
    // lane dashes
    g.strokeStyle = "rgba(198,212,234,0.4)";
    g.lineWidth = 4 * this.S;
    g.lineCap = "round";
    const laneW = this.roadW / LANES;
    for (let l = 1; l < LANES; l++) {
      g.beginPath();
      let pen = false;
      for (let i = 0; i < n; i++) {
        const wy = this.distance + this.playerY - this.roadL[i].y;
        const on = Math.floor(wy / (42 * this.S)) % 2 === 0;
        const x = this.roadCenter(wy) - half + laneW * l;
        if (on) {
          if (!pen) {
            g.moveTo(x, this.roadL[i].y);
            pen = true;
          } else g.lineTo(x, this.roadL[i].y);
        } else pen = false;
      }
      g.stroke();
    }
  }

  private drawSkids(g: CanvasRenderingContext2D) {
    const w2 = 3 * this.S;
    const h2 = 7 * this.S;
    for (const s of this.skids) {
      const sy = this.screenY(s.worldY);
      if (sy < -20 || sy > this.h + 20) continue;
      const x = this.roadCenter(s.worldY) + s.off;
      g.globalAlpha = s.alpha;
      g.fillStyle = "#141b29";
      g.fillRect(x - w2, sy - h2, w2 * 2, h2 * 2);
    }
    g.globalAlpha = 1;
  }

  private drawCoins(g: CanvasRenderingContext2D) {
    for (const c of this.coinsArr) {
      const sy = this.screenY(c.worldY);
      if (sy < -40 || sy > this.h + 40) continue;
      const cx = this.roadCenter(c.worldY) + c.off;
      const bob = Math.sin(this.time * 3 + c.phase) * 2.5 * this.S;
      this.drawGlow(g, this.sprGlowGold, cx, sy + bob, 0.9 * this.S + Math.sin(this.time * 4 + c.phase) * 0.08, 0.35);
      const spin = Math.max(0.25, Math.abs(Math.cos(this.time * 4.5 + c.phase)));
      g.save();
      g.translate(cx, sy + bob);
      g.scale(spin * this.S, this.S);
      g.drawImage(this.sprCoin.c, -this.sprCoin.w / 2, -this.sprCoin.h / 2, this.sprCoin.w, this.sprCoin.h);
      g.restore();
    }
  }

  private drawPickups(g: CanvasRenderingContext2D) {
    for (const p of this.pickups) {
      const sy = this.screenY(p.worldY);
      if (sy < -50 || sy > this.h + 50) continue;
      const cx = this.roadCenter(p.worldY) + p.off;
      const bob = Math.sin(this.time * 2.4 + p.phase) * 3 * this.S;
      const spr = p.kind === "samovar" ? this.sprSamovar : this.sprMedkit;
      const glow = p.kind === "samovar" ? this.sprGlowGold : this.sprGlowGreen;
      this.drawGlow(g, glow, cx, sy + bob, 1.1 * this.S, 0.4);
      g.save();
      g.translate(cx, sy + bob);
      g.scale(this.S, this.S);
      g.rotate(Math.sin(this.time * 1.8 + p.phase) * 0.12);
      g.drawImage(spr.c, -spr.w / 2, -spr.h / 2, spr.w, spr.h);
      g.restore();
    }
  }

  private drawTraffic(g: CanvasRenderingContext2D) {
    for (const t of this.traffic) {
      const sy = this.screenY(t.worldY);
      if (sy < -180 || sy > this.h + 180) continue;
      const cx = this.carX(t);
      const spr = carSprite(t.kind, t.color);
      const dims = CAR_DIMS[t.kind];
      g.save();
      g.translate(cx, sy);
      g.scale(this.S, this.S);
      g.rotate(Math.sin(this.time * 1.6 + t.seed) * 0.03);
      g.drawImage(spr.c, -spr.w / 2, -spr.h / 2, spr.w, spr.h);
      // taillight glow
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.55;
      const gw = 9;
      g.drawImage(this.sprGlowRed.c, -11 - gw / 2, dims.l / 2 - 4 - gw / 2, gw, gw);
      g.drawImage(this.sprGlowRed.c, 11 - gw / 2, dims.l / 2 - 4 - gw / 2, gw, gw);
      g.restore();
    }
  }

  private drawPlayer(g: CanvasRenderingContext2D) {
    const p = this.player;
    g.save();
    g.translate(p.x, this.playerY);
    g.scale(this.S, this.S);
    // headlight cones
    g.save();
    g.rotate(p.angle);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = this.state === "dying" ? 0.12 : 0.34 + Math.sin(this.time * 41) * 0.04;
    g.drawImage(this.sprCone.c, -45, -44 - 210, 90, 210);
    const hg = 10;
    g.globalAlpha = 0.8;
    g.drawImage(this.sprGlowWarm.c, -13 - hg / 2, -46 - hg / 2, hg, hg);
    g.drawImage(this.sprGlowWarm.c, 13 - hg / 2, -46 - hg / 2, hg, hg);
    g.restore();
    g.rotate(p.angle);

    // Animated blue nitro flames behind the car
    if (this.input.nitro && this.nitroEnergy > 0 && this.state === "playing") {
      const flicker = 1 + Math.sin(this.time * 42) * 0.18;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.95;

      const flame = g.createLinearGradient(0, 38, 0, 88 * flicker);
      flame.addColorStop(0, "rgba(220,255,255,0.95)");
      flame.addColorStop(0.25, "rgba(0,210,255,0.95)");
      flame.addColorStop(0.65, "rgba(0,95,255,0.65)");
      flame.addColorStop(1, "rgba(0,40,255,0)");

      g.fillStyle = flame;
      g.beginPath();
      g.moveTo(-8, 38);
      g.quadraticCurveTo(-17, 57, -5, 88 * flicker);
      g.quadraticCurveTo(0, 76, 8, 38);
      g.closePath();
      g.fill();

      g.beginPath();
      g.moveTo(-17, 39);
      g.quadraticCurveTo(-25, 55, -18, 68 * flicker);
      g.quadraticCurveTo(-10, 57, -11, 39);
      g.closePath();
      g.fill();

      g.beginPath();
      g.moveTo(11, 39);
      g.quadraticCurveTo(25, 55, 18, 68 * flicker);
      g.quadraticCurveTo(10, 57, 17, 39);
      g.closePath();
      g.fill();

      g.restore();
    }

    const blink = this.invT > 0 && Math.floor(this.time * 14) % 2 === 0;
    g.globalAlpha = blink ? 0.35 : 1;
    g.drawImage(this.sprPlayer.c, -this.sprPlayer.w / 2, -this.sprPlayer.h / 2, this.sprPlayer.w, this.sprPlayer.h);
    g.globalAlpha = 1;
    if (this.input.brake && this.state === "playing") {
      g.globalCompositeOperation = "lighter";
      const bg = 11;
      g.drawImage(this.sprGlowRed.c, -13 - bg / 2, 40 - bg / 2, bg, bg);
      g.drawImage(this.sprGlowRed.c, 13 - bg / 2, 40 - bg / 2, bg, bg);
    }
    g.restore();
  }

  private drawParts(g: CanvasRenderingContext2D) {
    for (const p of this.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      g.globalAlpha = a;
      g.globalCompositeOperation = p.add ? "lighter" : "source-over";
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (p.add ? 1 : 1.4 - a * 0.4), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  private drawFlakes(g: CanvasRenderingContext2D) {
    g.fillStyle = "rgba(240,246,255,0.85)";
    for (const f of this.flakes) {
      g.globalAlpha = 0.25 + f.z * 0.6;
      g.beginPath();
      g.arc(f.x, f.y, f.z * 2.1 * this.S, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  private drawSpeedLines(g: CanvasRenderingContext2D) {
    const sp01 = this.speed / (MAX_SPEED * this.S);
    if (sp01 < 0.62 || this.state === "paused") return;
    const count = Math.floor((sp01 - 0.6) * 26);
    g.strokeStyle = "rgba(220,232,250,0.09)";
    g.lineWidth = 1.6;
    g.beginPath();
    const len = 40 + sp01 * 90;
    for (let i = 0; i < count; i++) {
      const x = Math.random() * this.w;
      const y = Math.random() * this.h;
      g.moveTo(x, y);
      g.lineTo(x, y + len);
    }
    g.stroke();
  }

  private drawPopups(g: CanvasRenderingContext2D) {
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const p of this.popups) {
      const t = 1 - p.life / p.max;
      const scale = t < 0.18 ? 0.5 + (t / 0.18) * 0.5 : 1;
      g.save();
      g.translate(p.x, p.y);
      g.scale(scale, scale);
      g.globalAlpha = clamp(p.life / (p.max * 0.5), 0, 1);
      g.font = `${Math.round(p.size * this.S)}px 'Russo One', Arial, sans-serif`;
      g.strokeStyle = "rgba(5,10,18,0.85)";
      g.lineWidth = 4;
      g.strokeText(p.text, 0, 0);
      g.fillStyle = p.color;
      g.fillText(p.text, 0, 0);
      g.restore();
    }
    g.globalAlpha = 1;
  }

  private drawGlow(g: CanvasRenderingContext2D, spr: Sprite, x: number, y: number, scale: number, alpha: number) {
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = alpha;
    const w = spr.w * scale;
    const h = spr.h * scale;
    g.drawImage(spr.c, x - w / 2, y - h / 2, w, h);
    g.restore();
  }
}
