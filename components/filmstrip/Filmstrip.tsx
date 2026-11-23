"use client";

import Image from "next/image";
import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

interface FilmstripImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

interface FilmstripProps {
  images: FilmstripImage[];
  className?: string;
}

const TIMING = {
  cycle: 18,
  holdRatio: 0.6,
  activeScale: 1.25,
} as const;

function power3InOut(t: number) {
  return t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;
}

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");

  query.addEventListener("change", callback);

  return () => query.removeEventListener("change", callback);
}

function getReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeVisibility(callback: () => void) {
  document.addEventListener("visibilitychange", callback);

  return () => document.removeEventListener("visibilitychange", callback);
}

const getVisibility = () => document.visibilityState === "visible";
const getServerReducedMotion = () => true;
const getServerVisibility = () => false;

type Selection = {
  index: number;
  phase: "hold" | "transition";
};

export function Filmstrip({ images, className = "" }: FilmstripProps) {
  const container = useRef<HTMLElement>(null);
  const inView = useInView(container, { amount: 0.1 });

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );

  const visible = useSyncExternalStore(
    subscribeVisibility,
    getVisibility,
    getServerVisibility,
  );

  const [paused, setPaused] = useState(false);
  const [selection, setSelection] = useState<Selection>({
    index: 0,
    phase: "hold",
  });

  const activeIndex = selection.index % Math.max(images.length, 1);
  const activeImage = images[activeIndex];

  const stepDuration = TIMING.cycle / Math.max(images.length, 1);
  const holdDuration = stepDuration * TIMING.holdRatio;
  const transitionDuration = stepDuration * (1 - TIMING.holdRatio);

  const canPlay =
    images.length > 1 && !paused && !reducedMotion && visible && inView;

  useEffect(() => {
    if (!canPlay) return;

    const delay =
      selection.phase === "hold" ? holdDuration : transitionDuration;

    const timeout = window.setTimeout(() => {
      setSelection((current) =>
        current.phase === "hold"
          ? {
              index: (current.index + 1) % images.length,
              phase: "transition",
            }
          : {
              index: current.index,
              phase: "hold",
            },
      );
    }, delay * 1000);

    return () => window.clearTimeout(timeout);
  }, [canPlay, selection, images.length, holdDuration, transitionDuration]);

  function selectImage(index: number) {
    setSelection({
      index,
      phase: reducedMotion || index === activeIndex ? "hold" : "transition",
    });
  }

  if (!activeImage) return null;

  return (
    <section
      ref={container}
      aria-label="Galeria Filmstrip"
      className={`relative isolate h-svh min-h-80 w-full overflow-clip bg-black ${className}`}
    >
      <div className="absolute inset-0" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.div
            key={`${activeIndex}-${activeImage.src}`}
            className="absolute inset-0"
            initial={{
              opacity: reducedMotion ? 1 : 0,
              scale: reducedMotion ? 1 : 1.04,
            }}
            animate={{
              opacity: 1,
              scale: 1,
            }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0 : transitionDuration,
              ease: power3InOut,
            }}
          >
            <Image
              src={activeImage.src}
              alt=""
              fill
              sizes="100vw"
              loading="eager"
              className="object-cover"
            />
          </motion.div>
        </AnimatePresence>
      </div>

      <div
        role="group"
        aria-label="Selecionar imagem"
        className="absolute top-1/2 left-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center"
      >
        {images.map((image, index) => {
          const isActive = index === activeIndex;

          return (
            <motion.button
              key={`${index}-${image.src}`}
              type="button"
              aria-label={`Exibir ${image.alt}`}
              aria-pressed={isActive}
              onClick={() => selectImage(index)}
              animate={{
                scale: isActive && !reducedMotion ? TIMING.activeScale : 1,
              }}
              transition={{
                duration: reducedMotion ? 0 : transitionDuration,
                ease: power3InOut,
              }}
              style={{
                aspectRatio: `${image.width} / ${image.height}`,
                zIndex: isActive ? 1 : 0,
              }}
              className={`relative h-[clamp(2.75rem,8svh,5.625rem)] shrink-0 cursor-pointer bg-black focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                isActive ? "ring-1 ring-white/70" : ""
              }`}
            >
              <Image
                src={image.src}
                alt=""
                fill
                sizes="90px"
                className="object-contain"
                draggable={false}
              />
            </motion.button>
          );
        })}
      </div>

      {!reducedMotion && images.length > 1 && (
        <button
          type="button"
          aria-label={paused ? "Reproduzir sequência" : "Pausar sequência"}
          aria-pressed={paused}
          onClick={() => setPaused((current) => !current)}
          className="absolute right-5 bottom-5 z-20 flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/60 text-white backdrop-blur-md transition-colors hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="currentColor"
            aria-hidden="true"
          >
            {paused ? (
              <path d="M4 2 12 7 4 12Z" />
            ) : (
              <path d="M3 2h3v10H3zm5 0h3v10H8z" />
            )}
          </svg>
        </button>
      )}
    </section>
  );
}
