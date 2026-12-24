"use client";

// Restarts the animation when lib/motion.ts is saved in dev.
// @refresh reset

import { useEffect, useRef } from "react";
import {
  breeze,
  createFlakes,
  fadeForce,
  LAYERS,
  repel,
  stepFlakes,
  toCell,
  trailOf,
  type Flake,
  type Grid,
  type Point,
} from "@/lib/snow";
import { loadOptions, onOptionChange } from "@/lib/options";
import { FIREPLACE, MESSAGE } from "@/lib/settings";
import { createTreeLayer } from "@/lib/tree-layer";

const FONT_SIZE = 16;
const CELL_HEIGHT = 18;
/** Characters of a trail, from the flake to its end, and how bright it starts. */
const TRAIL = "::..";
const TRAIL_OPACITY = 0.6;
/** Longest step per frame, so the snow does not jump when a hidden tab comes back. */
const MAX_FRAME_SECONDS = 0.1;
/** Building the tree takes a moment, so it waits for a slider to rest. In milliseconds. */
const REBUILD_DELAY = 250;

/** Whether an event is on the page itself, and not on the button or the dialog above it. */
const isOnScene = ({ target }: Event) =>
  !(target instanceof Element && target.closest("dialog, button"));

export function AsciiScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  /** The phrase again, for screen readers, which cannot see the canvas. */
  const spoken = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    loadOptions();
    const styles = getComputedStyle(canvas);
    const colors = LAYERS.map(({ color }) => styles.getPropertyValue(color));
    const font = `${FONT_SIZE}px ${styles.fontFamily}`;

    let grid: Grid = { cols: 0, rows: 0 };
    let cellWidth = 0;
    let flakes: Flake[] = [];
    let tree: ReturnType<typeof createTreeLayer> | undefined;
    let pointer: Point = { x: 0, y: 0 };
    let present = false;
    /** How far the pointer moved since the last frame. */
    let stroke: Point = { x: 0, y: 0 };
    let force = 0;
    let isBurning = FIREPLACE.lit;
    /** Whether the gifts are open and the phrase is out. */
    let isOpen = false;
    let elapsed = 0;
    let last = performance.now();
    let frameId = 0;

    const drawSnow = (from: number, to: number) => {
      const wind = breeze(elapsed);
      const put = (char: string, { x, y }: Point, push: number) => {
        const drawn = repel({ x: x * cellWidth, y: y * CELL_HEIGHT }, pointer, force * push);
        const { col, row } = toCell({ x: drawn.x / cellWidth, y: drawn.y / CELL_HEIGHT });
        ctx.fillText(char, col * cellWidth, row * CELL_HEIGHT);
      };
      ctx.font = font;
      for (const flake of flakes) {
        const { layer } = flake;
        if (layer < from || layer > to) continue;
        const { char, push } = LAYERS[layer];
        ctx.fillStyle = colors[layer];
        for (const point of trailOf(flake, wind)) {
          ctx.globalAlpha = TRAIL_OPACITY * point.fade;
          // The farthest flakes are dots already, so their trail must not outweigh them.
          const mark = layer === 0 ? "." : TRAIL[Math.floor((1 - point.fade) * TRAIL.length)];
          put(mark, point, push);
        }
        ctx.globalAlpha = 1;
        put(char, flake, push);
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      const nearest = LAYERS.length - 1;
      drawSnow(0, nearest - 1);
      tree?.draw(ctx, elapsed, breeze(elapsed), pointer, force);
      drawSnow(nearest, nearest);
    };

    const frame = (now: number) => {
      const seconds = Math.min((now - last) / 1000, MAX_FRAME_SECONDS);
      last = now;
      elapsed += seconds;
      force = fadeForce(force, present, seconds);
      stepFlakes(flakes, grid, seconds, breeze(elapsed));
      tree?.step(seconds, elapsed, breeze(elapsed), pointer, stroke, present, {
        isBurning,
        isOpen,
      });
      stroke = { x: 0, y: 0 };
      draw();
      frameId = requestAnimationFrame(frame);
    };

    const speak = () => {
      if (spoken.current) spoken.current.textContent = isOpen ? MESSAGE.text : "";
    };
    const buildLayer = () => {
      const screen = { width: canvas.clientWidth, height: canvas.clientHeight };
      tree = createTreeLayer(styles, screen, devicePixelRatio, { isBurning, isOpen });
    };
    let rebuildId: ReturnType<typeof setTimeout> | undefined;
    const stopListening = onOptionChange(({ id, redraw }) => {
      if (id === "FIREPLACE.lit") isBurning = FIREPLACE.lit;
      if (redraw === "message") {
        tree?.rewriteMessage(isOpen);
        speak();
      }
      if (redraw === "tree" && tree) {
        clearTimeout(rebuildId);
        rebuildId = setTimeout(buildLayer, REBUILD_DELAY);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = canvas;
      canvas.width = clientWidth * devicePixelRatio;
      canvas.height = clientHeight * devicePixelRatio;
      // Resizing a canvas resets its context.
      ctx.scale(devicePixelRatio, devicePixelRatio);
      ctx.font = font;
      ctx.textBaseline = "top";
      cellWidth = ctx.measureText("*").width;
      grid = {
        cols: Math.ceil(clientWidth / cellWidth),
        rows: Math.ceil(clientHeight / CELL_HEIGHT),
      };
      flakes = createFlakes(grid);
      buildLayer();
      draw();
    });

    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };
    /** Where an event is on the canvas, which scrolls with the page on short screens. */
    const pointOf = ({ clientX, clientY }: { clientX: number; clientY: number }): Point => {
      const { left, top } = canvas.getBoundingClientRect();
      return { x: clientX - left, y: clientY - top };
    };
    const moveTo = (event: { clientX: number; clientY: number }) => {
      const { x, y } = pointOf(event);
      if (present) {
        stroke = { x: stroke.x + x - pointer.x, y: stroke.y + y - pointer.y };
      }
      pointer = { x, y };
      present = true;
    };
    const leave = () => {
      present = false;
    };
    // The browser cancels touch pointer events once a scroll starts, so touch has its own events.
    const touch = (event: TouchEvent) => {
      if (isOnScene(event)) moveTo(event.touches[0]);
    };
    window.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType === "touch") return;
        if (!isOnScene(event)) return leave();
        moveTo(event);
        document.documentElement.style.cursor =
          tree?.isFireplace(pointer) || tree?.isGift(pointer) ? "pointer" : "";
      },
      options,
    );
    document.documentElement.addEventListener("pointerleave", leave, options);
    window.addEventListener(
      "click",
      (event) => {
        if (!isOnScene(event)) return;
        const at = pointOf(event);
        if (tree?.isGift(at)) {
          isOpen = !isOpen;
          tree.hopGifts();
          speak();
          // On a short screen the phrase would show up out of sight, at the top of the page.
          if (isOpen) window.scrollTo({ top: 0, behavior: "smooth" });
        } else if (tree?.isFireplace(at)) {
          isBurning = !isBurning;
        }
      },
      options,
    );
    window.addEventListener("touchstart", touch, options);
    window.addEventListener("touchmove", touch, options);
    window.addEventListener("touchend", leave, options);
    window.addEventListener("touchcancel", leave, options);

    // The cell size depends on the font. If it fails to load, the fallback monospace is fine.
    document.fonts
      .load(font)
      .catch(() => {})
      .then(() => {
        if (listeners.signal.aborted) return;
        resizeObserver.observe(canvas);
        frameId = requestAnimationFrame(frame);
      });

    return () => {
      listeners.abort();
      stopListening();
      clearTimeout(rebuildId);
      document.documentElement.style.cursor = "";
      resizeObserver.disconnect();
      cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <>
      <canvas ref={ref} className="ascii-scene" aria-hidden="true" />
      <p ref={spoken} className="spoken" aria-live="polite" />
    </>
  );
}
