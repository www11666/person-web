"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { galaxyFlow } from "./galaxy-flow";
import styles from "./auth-tech.module.css";

// A single winding dust lane links the clusters at opposite corners.
function spine(x: number) {
  return .86 - x * .78 + .055 * Math.sin(x * 9);
}

function scatter(x: number, y: number) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const top = scatter(ix, iy) * (1 - u) + scatter(ix + 1, iy) * u;
  const bottom = scatter(ix, iy + 1) * (1 - u) + scatter(ix + 1, iy + 1) * u;
  return top * (1 - v) + bottom * v;
}

// Bake the diffuse light at low resolution; fine stars are drawn separately.
function paintNebula(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const cloud = document.createElement("canvas");
  cloud.width = Math.max(2, Math.min(520, Math.ceil(width / 3)));
  cloud.height = Math.max(2, Math.min(360, Math.ceil(height / 3)));
  const brush = cloud.getContext("2d");
  if (!brush) return;
  const pixels = brush.createImageData(cloud.width, cloud.height);
  for (let y = 0; y < cloud.height; y++) {
    for (let x = 0; x < cloud.width; x++) {
      const u = x / cloud.width, v = y / cloud.height;
      const grain = .55 * noise(u * 12, v * 9) + .3 * noise(u * 32 + 9, v * 24) + .15 * noise(u * 87, v * 68);
      const distance = v - spine(u) + (grain - .5) * .26;
      const lane = 1 - .88 * Math.exp(-Math.pow(distance / .027, 2));
      const quietCenter = .42 + .58 * Math.min(1, 3 * Math.abs(u - .5));
      const light = Math.exp(-Math.pow(distance / .145, 2)) * lane * quietCenter * grain * grain;
      const warm = Math.exp(-Math.pow((u - .22) / .22, 2));
      const i = (y * cloud.width + x) * 4;
      pixels.data[i] = 6 + light * (165 + 140 * warm);
      pixels.data[i + 1] = 12 + light * (225 - 15 * warm);
      pixels.data[i + 2] = 24 + light * (255 - 82 * warm);
      pixels.data[i + 3] = 255;
    }
  }
  brush.putImageData(pixels, 0, 0);
  ctx.drawImage(cloud, 0, 0, width, height);
}

// Rasterize the fine stars once per resize. Each frame moves three layers.
function starLayer(width: number, height: number, count: number, depth: number, ratio: number) {
  const layer = document.createElement("canvas");
  layer.width = Math.ceil((width + 32) * ratio);
  layer.height = Math.ceil((height + 32) * ratio);
  const ctx = layer.getContext("2d");
  if (!ctx) return layer;
  ctx.scale(ratio, ratio);
  let seed = 137 + depth * 7919;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const w = width + 32, h = height + 32;

  for (let i = 0; i < count; i++) {
    const u = random();
    const spread = random() + random() + random() - 1.5;
    const inBand = random() < .68;
    const side = spread < 0 ? -1 : 1;
    const v = inBand ? spine(u) + spread * .15 + side * (.018 + .012 * Math.sin(u * 37)) : random();
    const x = u * w, y = v * h;
    const brilliance = random() ** 4;
    const size = .32 + brilliance * (.82 + depth * .24);
    const warm = random() < (u < .4 ? .35 : .12);
    ctx.fillStyle = warm ? "#ffe3bb" : "#c6e2ff";
    ctx.globalAlpha = (.19 + brilliance * .77) * Math.min(1, .35 + width * height / 2_600_000);
    ctx.fillRect(x, y, size, size);
    if (brilliance > .998 && depth === 2) {
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 9);
      halo.addColorStop(0, warm ? "#ffe4bc" : "#e2f4ff");
      halo.addColorStop(.2, "#b4d9ff75");
      halo.addColorStop(1, "#a2caff00");
      ctx.fillStyle = halo;
      ctx.fillRect(x - 9, y - 9, 18, 18);
      ctx.globalAlpha = .45;
      ctx.fillStyle = "#e4f1ff";
      ctx.fillRect(x - 4, y, 8, .6);
      ctx.fillRect(x, y - 5, .6, 10);
    }
  }
  ctx.globalAlpha = 1;
  return layer;
}

const TOTAL_STARS = 200_000;
const STREAM_STARS = 8_000;
const MOTION_PREFERENCE = "login-starfield-motion";

function makeStream() {
  return Array.from({ length: STREAM_STARS }, (_, i) => ({
    phase: scatter(i, 41),
    speed: .009 + scatter(i, 42) * .026,
    lane: (i % 7 - 3) * .026,
    jitter: (scatter(i, 43) - .5) * .039,
    size: .45 + scatter(i, 44) ** 3 * 1.2,
  }));
}

export function AuthAtmosphere() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flowCanvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const motionControl = useRef<(enabled: boolean) => void>();
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const [reduced, setReduced] = useState(true);
  const playing = motionOverride ?? !reduced;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(preference.matches);
    sync();
    try {
      const saved = sessionStorage.getItem(MOTION_PREFERENCE);
      if (saved === "play" || saved === "pause") setMotionOverride(saved === "play");
    } catch { /* The page can still toggle motion without storage. */ }
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const flow = flowCanvas.current && galaxyFlow(flowCanvas.current, TOTAL_STARS);
    const stream = flow ? [] : makeStream();
    let strength = 0;
    let pointerX = 0, pointerY = 0;
    const editing = () => !!document.activeElement?.matches("input, textarea, [contenteditable=true]");

    let motion = false;
    const input = { x: 0, y: 0, active: false };
    let width = 0;
    let height = 0;
    let frame = 0;
    let previous = 0;
    let nebula: HTMLCanvasElement | null = null;
    let stars: HTMLCanvasElement[] = [];

    function paint(time: number) {
      if (!context) return;
      strength += ((input.active && !editing() ? 1 : 0) - strength) * .16;
      pointerX += (input.x - pointerX) * .22;
      pointerY += (input.y - pointerY) * .22;
      if (flow) {
        flow.draw(time, pointerX, pointerY, strength);
        return;
      }
      // The fallback advects cached star strips along the same galactic spine.
      // Wrap both axes so even the distant layers keep crossing the full scene.
      context.clearRect(0, 0, width, height);
      if (nebula) context.drawImage(nebula, 0, 0, width, height);
      stars.forEach((layer, depth) => {
        const slices = 96;
        const strip = width / slices;
        const scale = layer.width / (width + 32);
        const advance = (time * (.003 + depth * .003)) % 1;
        for (let i = 0; i < slices; i++) {
          const u = (i + .5) / slices;
          const dest = (u + advance) % 1;
          const x = dest * width - strip / 2;
          const distance = Math.abs(pointerX - x) / 180;
          const pull = Math.max(0, 1 - distance) ** 2 * strength;
          const y = (spine(dest) - spine(u)) * height +
            (pointerY - spine(dest) * height) * .07 * pull;
          const drawStrip = (left: number, top: number) => context.drawImage(layer,
            (16 + i * strip) * scale, 16 * scale, strip * scale, height * scale,
            left, top, strip + .5, height);
          for (const left of [x, x < 0 ? x + width : x - width]) {
            if (left >= width || left + strip < 0) continue;
            drawStrip(left, y);
            drawStrip(left, y > 0 ? y - height : y + height);
          }
        }
      });
      context.fillStyle = "#d8e9ff";
      context.strokeStyle = "rgba(191,218,248,.55)";
      context.beginPath();
      for (let i = 0; i < stream.length; i++) {
        const star = stream[i];
        const u = (star.phase + time * star.speed) % 1;
        const ripple = Math.sin(u * 13 + star.lane * 34 + time * .16) * .017;
        let x = u * width;
        let y = (spine(u) + star.lane + star.jitter + ripple) * height;
        const dx = pointerX - x, dy = pointerY - y;
        const pull = Math.max(0, 1 - Math.hypot(dx, dy) / 160) ** 2 * strength * .65;
        x += dx * pull;
        y += dy * pull;
        context.globalAlpha = .2 + star.size * .28;
        context.fillRect(x, y, star.size, star.size);
        if (i % 97 === 0) {
          const length = 2 + star.speed * width * .085;
          const slope = (-.78 + .495 * Math.cos(u * 9) + .221 * Math.cos(u * 13 + star.lane * 34 + time * .16)) * height / width;
          context.moveTo(x, y);
          context.lineTo(x - length, y - slope * length);
        }
      }
      context.globalAlpha = 1;
      context.stroke();
    }

    function tick(now: number) {
      if (!previous || now - previous >= 32) {
        if (previous) elapsed.current += Math.min(now - previous, 80) / 1000;
        previous = now;
        paint(elapsed.current);
      }
      frame = requestAnimationFrame(tick);
    }

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (flow) {
        paintNebula(context, width, height);
        flow.resize(width, height, ratio);
        element.dataset.particles = String(TOTAL_STARS);
        paint(elapsed.current);
        return;
      }
      nebula = document.createElement("canvas");
      nebula.width = Math.min(width, 520);
      nebula.height = Math.min(height, 360);
      const brush = nebula.getContext("2d");
      if (brush) paintNebula(brush, nebula.width, nebula.height);
      const perLayer = (TOTAL_STARS - STREAM_STARS) / 3;
      stars = [0, 1, 2].map(depth => starLayer(width, height, perLayer, depth, Math.min(1.5, ratio)));
      element.dataset.particles = String(perLayer * stars.length + stream.length);
      paint(elapsed.current);
    });
    resize.observe(element);

    function point(event: PointerEvent) {
      if (event.pointerType !== "mouse" || editing()) { input.active = false; return; }
      const bounds = element?.getBoundingClientRect();
      if (!bounds) return;
      input.x = event.clientX - bounds.left;
      input.y = event.clientY - bounds.top;
      input.active = true;
    }
    const clear = () => { input.active = false; };

    const stopAtFocus = () => { if (editing()) { clear(); strength = 0; } };
    document.addEventListener("focusin", stopAtFocus);
    motionControl.current = enabled => {
      if (enabled === motion) return;
      motion = enabled;
      if (enabled) {
        previous = 0;
        window.addEventListener("pointermove", point, { passive: true });
        document.documentElement.addEventListener("pointerleave", clear);
        frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        window.removeEventListener("pointermove", point);
        document.documentElement.removeEventListener("pointerleave", clear);
      }
    };

    return () => {
      motionControl.current = undefined;
      document.removeEventListener("focusin", stopAtFocus);
      flow?.dispose();
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", point);
      document.documentElement.removeEventListener("pointerleave", clear);
    };
  }, []);

  useEffect(() => {
    motionControl.current?.(playing);
  }, [playing]);

  function toggleMotion() {
    const enabled = !playing;
    setMotionOverride(enabled);
    try {
      sessionStorage.setItem(MOTION_PREFERENCE, enabled ? "play" : "pause");
    } catch { /* The current state is still applied. */ }
  }

  return (
    <>
      <canvas ref={canvas} className={styles.atmosphere} aria-hidden="true" />
      <canvas ref={flowCanvas} className={styles.atmosphere} aria-hidden="true" />
      <button
        type="button"
        className={styles.motionToggle}
        aria-pressed={!playing}
        onClick={toggleMotion}
        aria-label={playing ? "暂停背景动效" : "播放背景动效"}
        title={playing ? "暂停背景动效" : "播放背景动效"}
      >
        {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
      </button>
    </>
  );
}
