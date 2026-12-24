@AGENTS.md

# Données produits

- Après l'import (`npm run seed:sql`, puis coller `supabase/seed_catalogue.sql` dans l'éditeur SQL de Supabase), **la base Supabase est la source des produits et des prix** (tables `categories` et `products`, lecture publique `is_active = true`, clé publishable, renouvelée toutes les 60 s). Modifier un produit ou un prix = le faire dans Supabase, jamais dans le code.
- `src/data/products.json` (généré depuis `products.csv`) ne sert plus que de **repli** : variables Supabase absentes, erreur Supabase ou base vide. Le site ne s'affiche jamais vide.
- Accès au catalogue : `await getCatalogue()` (`src/data/products.ts`), côté serveur uniquement. Les lignes Supabase sont converties au format de `products.json` par `src/data/catalogue-db.ts`.
- Variables : `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`.env.local`, modèle dans `.env.example`). Aucune clé secrète / service_role dans le code du site.
