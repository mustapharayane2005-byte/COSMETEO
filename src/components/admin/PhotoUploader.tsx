"use client";

import { useRef, useState } from "react";
import { setProductImage } from "@/app/admin/actions";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/supabase/env";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const LARGEUR_MAX = 1200;
const POIDS_MAX = 2 * 1024 * 1024;

type Encodee = { blob: Blob; ext: "webp" | "jpg"; type: string };

/** Réduit à 1200 px de large maximum et convertit en WebP (JPEG si le navigateur ne sait pas encoder en WebP, ex. Safari). */
async function preparer(file: File): Promise<Encodee | null> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, LARGEUR_MAX / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // Fond blanc : un PNG transparent ne devient pas noir en JPEG.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encoder = (type: string, q: number) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, q));
  for (const q of [0.85, 0.72, 0.6, 0.48]) {
    const w = await encoder("image/webp", q);
    if (w && w.type === "image/webp") {
      if (w.size <= POIDS_MAX) return { blob: w, ext: "webp", type: "image/webp" };
      continue;
    }
    // Pas d'encodage WebP sur ce navigateur : JPEG.
    const j = await encoder("image/jpeg", q);
    if (j && j.size <= POIDS_MAX) return { blob: j, ext: "jpg", type: "image/jpeg" };
  }
  return null;
}

type Props = {
  /** Absent à la création : la photo est envoyée, son adresse est transmise au formulaire (onUploaded) et enregistrée avec le produit. */
  productId?: string;
  /** Début du nom de fichier : slug du produit, ou nom saisi à la création. */
  slug: string;
  imageUrl: string | null;
  provisional: boolean;
  onUploaded?: (url: string) => void;
};

export default function PhotoUploader({ productId, slug, imageUrl, provisional, onUploaded }: Props) {
  const [url, setUrl] = useState(imageUrl);
  const [prov, setProv] = useState(provisional);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMsg(null);
    if (!slug) return setMsg({ ok: false, text: "Saisissez d'abord le nom du produit, puis ajoutez la photo." });
    if (!TYPES.includes(file.type)) return setMsg({ ok: false, text: "Format refusé : utilisez une photo JPEG, PNG ou WebP." });
    setBusy(true);
    try {
      const prete = await preparer(file);
      if (!prete) return setMsg({ ok: false, text: "La photo reste trop lourde (plus de 2 Mo) après réduction. Choisissez une image plus légère." });
      const chemin = `products/${slug}-${Date.now()}.${prete.ext}`;
      const supabase = createBrowserSupabase();
      const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(chemin, prete.blob, { contentType: prete.type, upsert: false });
      if (error) return setMsg({ ok: false, text: "Envoi refusé. Reconnectez-vous puis réessayez." });
      const publique = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(chemin).data.publicUrl;
      if (productId) {
        const res = await setProductImage(productId, publique);
        if (res.error) return setMsg({ ok: false, text: res.error });
      }
      setUrl(publique);
      setProv(false);
      onUploaded?.(publique);
      setMsg({ ok: true, text: productId ? "Photo enregistrée. Elle est visible sur le site." : "Photo prête. Elle sera enregistrée avec le produit." });
    } catch {
      setMsg({ ok: false, text: "Impossible de lire cette image. Essayez une autre photo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Photo du produit" className="rounded-2xl bg-white p-5 shadow-sm">
      <div className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-[#f5f5f5]">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- aperçu admin : l'image peut venir du bucket Supabase ou de /public
          <img src={url} alt="Aperçu de la photo du produit" className="size-full object-contain" />
        ) : (
          <span className="text-sm text-[#5b564e]">Aucune photo</span>
        )}
      </div>
      {prov && url && <p className="mt-2 text-xs text-[#244a85]">Photo provisoire : à remplacer par la photo définitive.</p>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={choisir} className="sr-only" tabIndex={-1} />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="mt-4 min-h-12 w-full rounded-full border border-[#173c32] text-base font-semibold text-[#173c32] disabled:opacity-60"
      >
        {busy ? "Envoi en cours…" : url ? "Changer la photo" : "Ajouter une photo"}
      </button>
      <p className="mt-2 text-xs text-[#5b564e]">JPEG, PNG ou WebP. Réduite à 1200 px et convertie automatiquement (2 Mo maximum).</p>
      <div aria-live="polite">
        {msg && (
          <p role={msg.ok ? undefined : "alert"} className={`mt-3 rounded-xl p-3 text-sm font-medium ${msg.ok ? "bg-[#e3f1e8] text-[#1d5a37]" : "bg-[#fde8e6] text-[#b3261e]"}`}>
            {msg.text}
          </p>
        )}
      </div>
    </section>
  );
}
