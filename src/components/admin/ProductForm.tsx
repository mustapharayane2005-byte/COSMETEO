"use client";

import { useActionState } from "react";
import { createProduct, updateProduct, type ActionState } from "@/app/admin/actions";

export type ProductFormValues = {
  id: string;
  name: string;
  description: string;
  brand: string;
  format: string;
  category_id: string;
  price: string;
  old_price: string;
  stock: string;
  badge: string;
  is_active: boolean;
};

const champ = "mt-1 block min-h-12 w-full rounded-xl border border-[#d8d2c8] bg-white px-4 text-base";
const label = "text-sm font-medium";
const aide = "mt-1 block text-xs font-normal text-[#5b564e]";

type Props = {
  product: ProductFormValues;
  categories: { id: string; name: string }[];
  /** Marques existantes : proposées en suggestion, la saisie reste libre. */
  brands: string[];
  /** Création : formulaire vide, produit masqué par défaut, photo reçue de PhotoUploader. */
  creation?: { imageUrl: string; onNameChange: (name: string) => void };
};

export default function ProductForm({ product, categories, brands, creation }: Props) {
  const [state, action, pending] = useActionState<ActionState, FormData>(creation ? createProduct : updateProduct, {});
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-white p-5 shadow-sm md:p-6">
      {creation ? <input type="hidden" name="image_url" value={creation.imageUrl} /> : <input type="hidden" name="id" value={product.id} />}

      <label className={label}>
        Nom
        <input name="name" defaultValue={product.name} required maxLength={200} onChange={creation ? (e) => creation.onNameChange(e.target.value) : undefined} className={champ} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Marque
          <input name="brand" defaultValue={product.brand} maxLength={100} list="marques-existantes" autoComplete="off" className={champ} />
          <datalist id="marques-existantes">
            {brands.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </label>
        <label className={label}>
          Format
          <input name="format" defaultValue={product.format} maxLength={60} placeholder="ex. 200 ml" className={champ} />
        </label>
      </div>

      <label className={label}>
        Catégorie
        <select name="category_id" defaultValue={product.category_id} required className={champ}>
          {!product.category_id && <option value="">Choisir…</option>}
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <label className={label}>
        Description
        <textarea name="description" defaultValue={product.description} rows={5} maxLength={5000} className={`${champ} py-3`} />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Prix (FCFA)
          <input name="price" defaultValue={product.price} inputMode="numeric" pattern="[0-9 ]*" className={champ} />
          <span className={aide}>Vide = « Prix bientôt disponible » (achat désactivé).</span>
        </label>
        <label className={label}>
          Ancien prix (FCFA)
          <input name="old_price" defaultValue={product.old_price} inputMode="numeric" pattern="[0-9 ]*" className={champ} />
          <span className={aide}>Seulement pour une promotion : doit être supérieur au prix.</span>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Stock
          <input name="stock" defaultValue={product.stock} inputMode="numeric" pattern="[0-9]*" className={champ} />
          <span className={aide}>Vide = disponible. 0 = rupture.</span>
        </label>
        <label className={label}>
          Badge
          <select name="badge" defaultValue={product.badge} className={champ}>
            <option value="">Aucun</option>
            <option value="Top vente">Top vente</option>
            <option value="Cadeau">Cadeau</option>
            <option value="Nouveauté">Nouveauté</option>
          </select>
        </label>
      </div>

      <label className="flex min-h-12 items-center gap-3 text-base font-medium">
        <input type="checkbox" name="is_active" defaultChecked={product.is_active} className="size-6 accent-[#173c32]" />
        Visible sur le site
      </label>
      {creation && <p className="-mt-2 text-xs text-[#5b564e]">Le produit reste masqué tant que cette case n&apos;est pas cochée.</p>}

      <div aria-live="polite">
        {state.error && (
          <p role="alert" className="rounded-xl bg-[#fde8e6] p-3 text-sm font-medium text-[#b3261e]">
            {state.error}
          </p>
        )}
        {state.ok && <p className="rounded-xl bg-[#e3f1e8] p-3 text-sm font-medium text-[#1d5a37]">{state.ok}</p>}
      </div>

      <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-[#173c32] px-6 text-base font-semibold text-white disabled:opacity-60">
        {pending ? (creation ? "Création…" : "Enregistrement…") : creation ? "Créer le produit" : "Enregistrer"}
      </button>
    </form>
  );
}
