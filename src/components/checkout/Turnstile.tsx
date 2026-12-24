"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef } from "react";

type TurnstileApi = {
  render: (cible: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Widget anti-robot Cloudflare Turnstile. Placé dans un <form>, il y ajoute le champ caché « cf-turnstile-response ».
 * `essai` change à chaque réponse du serveur : le jeton ne servant qu'une fois, le widget est alors relancé.
 */
export default function Turnstile({ essai }: { essai: unknown }) {
  const cible = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  const afficher = useCallback(() => {
    if (!SITE_KEY || !window.turnstile || !cible.current || widget.current) return;
    widget.current = window.turnstile.render(cible.current, { sitekey: SITE_KEY, language: "fr", size: "flexible" });
  }, []);

  useEffect(
    () => () => {
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    },
    [],
  );

  useEffect(() => {
    if (widget.current) window.turnstile?.reset(widget.current);
  }, [essai]);

  if (!SITE_KEY) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={afficher} />
      <div ref={cible} className="mt-5 min-h-[65px]" />
    </>
  );
}
