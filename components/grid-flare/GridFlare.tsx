"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { animate, useInView, useMotionValue } from "motion/react";
import type { AnimationPlaybackControlsWithThen } from "motion/react";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { GRID } from "./model";
import type { GridImage } from "./model";

const GridFlareScene = dynamic(() => import("./GridFlareScene"), {
  ssr: false,
});

function subscribeVisibility(callback: () => void) {
  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
}

const getVisibility = () => document.visibilityState === "visible";
const getServerSnapshot = () => false;
const getServerReducedMotion = () => true;
const getReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function subscribeReducedMotion(callback: () => void) {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  preference.addEventListener("change", callback);
  return () => preference.removeEventListener("change", callback);
}

class SceneBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function StaticGrid({ images }: { images: GridImage[] }) {
  return (
    <div className="grid-flare-poster" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => {
        const row = Math.floor(index / 3) + 2;
        const column = index % 3;
        const image = images[(row * GRID.columns + column) % images.length];
        return (
          <div key={index} className="flex items-center justify-center">
            <Image
              src={image.src}
              alt=""
              width={image.width}
              height={image.height}
              unoptimized
              loading={index === 4 ? "eager" : "lazy"}
              className="h-full w-full object-contain"
            />
          </div>
        );
      })}
    </div>
  );
}

interface GridFlareProps {
  images: GridImage[];
  className?: string;
}

export function GridFlare({ images, className = "" }: GridFlareProps) {
  const container = useRef<HTMLElement>(null);
  const controls = useRef<AnimationPlaybackControlsWithThen | null>(null);
  const progress = useMotionValue(0);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );
  const inView = useInView(container, { amount: 0.05 });
  const visible = useSyncExternalStore(
    subscribeVisibility,
    getVisibility,
    getServerSnapshot,
  );
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const onReady = useCallback((loaded: boolean) => setReady(loaded), []);
  const onError = useCallback(() => setFailed(true), []);
  const canAnimate = images.length > 0 && !reducedMotion && !failed;
  const active = canAnimate && ready && !paused && visible && inView;

  useEffect(() => {
    if (!ready || !canAnimate) return;
    const playback = animate(progress, 1, {
      duration: GRID.duration,
      ease: "linear",
      repeat: Infinity,
    });
    playback.pause();
    controls.current = playback;
    return () => {
      playback.stop();
      controls.current = null;
      progress.set(0);
    };
  }, [canAnimate, progress, ready]);

  useEffect(() => {
    if (active) controls.current?.play();
    else controls.current?.pause();
  }, [active]);

  if (images.length === 0) return null;

  return (
    <section
      ref={container}
      aria-label="Galeria editorial em movimento"
      data-state={canAnimate ? (ready ? "ready" : "loading") : "static"}
      className={`grid-flare relative isolate h-svh min-h-80 w-full overflow-clip bg-black ${className}`}
    >
      <h1 className="sr-only">Estudos de movimento — Flare</h1>
      <ul className="sr-only">
        {images.map((image) => (
          <li key={image.src}>{image.alt}</li>
        ))}
      </ul>

      <div
        className={`absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${ready && canAnimate ? "opacity-0" : "opacity-100"}`}
      >
        <StaticGrid images={images} />
      </div>

      {canAnimate && (
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
          aria-hidden="true"
        >
          <SceneBoundary onError={onError}>
            <GridFlareScene
              images={images}
              progress={progress}
              active={active}
              onReady={onReady}
              onError={onError}
            />
          </SceneBoundary>
        </div>
      )}
    </section>
  );
}
