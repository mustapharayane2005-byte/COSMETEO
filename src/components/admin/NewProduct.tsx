"use client";

import { useState } from "react";
import PhotoUploader from "@/components/admin/PhotoUploader";
import ProductForm from "@/components/admin/ProductForm";
import { slugify } from "@/lib/slug";

const VIDE = {
  id: "",
  name: "",
  description: "",
  brand: "",
  format: "",
  category_id: "",
  price: "",
  old_price: "",
  stock: "",
  badge: "",
  is_active: false, // masqué tant que la case n'est pas cochée
};

/** Création : la photo est envoyée d'abord (nom de fichier tiré du nom saisi), puis enregistrée avec le produit. */
export default function NewProduct({ categories, brands }: { categories: { id: string; name: string }[]; brands: string[] }) {
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  return (
    <div className="mt-6 grid gap-6 md:grid-cols-[320px_1fr] md:items-start">
      <PhotoUploader slug={slugify(name)} imageUrl={null} provisional={false} onUploaded={setImageUrl} />
      <ProductForm product={VIDE} categories={categories} brands={brands} creation={{ imageUrl, onNameChange: setName }} />
    </div>
  );
}
