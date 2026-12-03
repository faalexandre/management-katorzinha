"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }

  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);

  return () => query.removeEventListener("change", onChange);
}

function getReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

/** Vrai si l'utilisateur a demandé moins d'animations (réglage du système). */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * Anime des valeurs vers leurs cibles : le graphique « pousse » depuis la ligne
 * de base à l'ouverture, puis glisse d'une valeur à l'autre quand les données
 * changent (autre produit). Sans animation (durée 0, mouvement réduit) les
 * valeurs sont appliquées immédiatement.
 *
 * Le premier rendu part de zéro, identique sur le serveur et le client : pas
 * d'écart d'hydratation.
 */
export function useTween(targets: number[], duration = 700): number[] {
  const reduced = usePrefersReducedMotion();
  const [values, setValues] = useState<number[]>(() => targets.map(() => 0));
  const current = useRef<number[]>(values);
  const frame = useRef<number | null>(null);
  const signature = targets.join("|");

  useEffect(() => {
    const goal = signature === "" ? [] : signature.split("|").map(Number);
    const apply = (next: number[]) => {
      current.current = next;
      setValues(next);
    };

    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }

    if (
      reduced ||
      duration <= 0 ||
      typeof requestAnimationFrame !== "function" ||
      goal.length === 0
    ) {
      apply(goal);
      return;
    }

    // Autre nombre de points (changement de période) : on repart de la ligne de base.
    const from =
      current.current.length === goal.length ? [...current.current] : goal.map(() => 0);
    // Le début est le temps du premier quadrillage (et non performance.now()) :
    // requestAnimationFrame fournit sa propre horloge, on reste ainsi cohérent.
    let start: number | null = null;

    const step = (now: number) => {
      if (start === null) {
        start = now;
      }

      const progress = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = easeOutCubic(progress);

      apply(goal.map((target, index) => from[index] + (target - from[index]) * eased));

      frame.current = progress < 1 ? requestAnimationFrame(step) : null;
    };

    apply(from);
    frame.current = requestAnimationFrame(step);

    return () => {
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
        frame.current = null;
      }
    };
  }, [signature, duration, reduced]);

  return values;
}

/**
 * Largeur (px) d'un élément, mise à jour quand il est redimensionné.
 * La référence est un « callback ref » : l'élément peut apparaître après le
 * premier rendu (données chargées plus tard) et sera quand même mesuré.
 */
export function useElementWidth<T extends HTMLElement>(fallback = 640) {
  const [element, setElement] = useState<T | null>(null);
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    if (!element) {
      return;
    }

    const measure = () => {
      const measured = element.getBoundingClientRect().width;
      setWidth(measured > 0 ? measured : fallback);
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, [element, fallback]);

  return { ref: setElement, width, element };
}
