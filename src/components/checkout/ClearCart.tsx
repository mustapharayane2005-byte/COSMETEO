"use client";

import { useEffect } from "react";
import { useCart } from "@/components/cart/CartContext";

/** Vide le panier une fois la commande enregistrée (affiché seulement sur la page de confirmation). */
export default function ClearCart() {
  const { clear } = useCart();
  useEffect(() => {
    clear();
  }, [clear]);
  return null;
}
