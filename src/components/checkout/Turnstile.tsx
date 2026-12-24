"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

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

/** Faux si la clé publique est absente : le widget n'est alors pas affiché et ne bloque pas le bouton (le serveur tranche). */
export const TURNSTILE_ACTIF = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Widget anti-robot Cloudflare Turnstile (mode managed, français). Placé dans un <form>, il y ajoute le champ caché
 * « cf-turnstile-response ». `onJeton` reçoit le jeton, ou null tant qu'il n'est pas (ou plus) valable.
 * `essai` change à chaque réponse du serveur : le jeton ne servant qu'une fois, le widget est alors relancé.
 */
export default function Turnstile({ essai, onJeton }: { essai: unknown; onJeton: (jeton: string | null) => void }) {
  const cible = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [expire, setExpire] = useState(false);

  const afficher = useCallback(() => {
    if (!SITE_KEY || !window.turnstile || !cible.current || widget.current) return;
    const relancer = () => {
      onJeton(null);
      setExpire(true);
      if (widget.current) window.turnstile?.reset(widget.current);
    };
    widget.current = window.turnstile.render(cible.current, {
      sitekey: SITE_KEY,
      language: "fr",
      size: "flexible",
      callback: (jeton: string) => {
        setExpire(false);
        onJeton(jeton);
      },
      "expired-callback": relancer,
      "error-callback": () => {
        relancer();
        return true;
      },
    });
  }, [onJeton]);

  useEffect(
    () => () => {
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!widget.current) return;
    onJeton(null);
    window.turnstile?.reset(widget.current);
  }, [essai, onJeton]);

  if (!SITE_KEY) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={afficher} />
      <div ref={cible} className="mt-5 min-h-[65px]" />
      {expire && (
        <p role="alert" className="mt-2 text-sm font-medium text-[#b3261e]">
          Vérification expirée, réessayez
        </p>
      )}
    </>
  );
}
