@AGENTS.md

# Données produits

- Après l'import (`npm run seed:sql`, puis coller `supabase/seed_catalogue.sql` dans l'éditeur SQL de Supabase), **la base Supabase est la source des produits et des prix** (tables `categories` et `products`, lecture publique `is_active = true`, clé publishable, renouvelée toutes les 60 s). Modifier un produit ou un prix = le faire dans Supabase, jamais dans le code.
- `src/data/products.json` (généré depuis `products.csv`) ne sert plus que de **repli** : variables Supabase absentes, erreur Supabase ou base vide. Le site ne s'affiche jamais vide.
- Accès au catalogue : `await getCatalogue()` (`src/data/products.ts`), côté serveur uniquement. Les lignes Supabase sont converties au format de `products.json` par `src/data/catalogue-db.ts`.
- Variables : `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`.env.local`, modèle dans `.env.example`). Aucune clé secrète / service_role dans le code du site.

# Admin (/admin)

- Gestion des produits : modifier et masquer seulement (ni création, ni suppression, ni commandes). Un seul compte, inscriptions désactivées dans Supabase ; aucun lien « créer un compte », erreur de connexion générique.
- **Sécurité** : clé publishable/anon uniquement, jamais de clé `service_role` ni secrète. Les droits viennent des règles RLS (écriture réservée au rôle `authenticated`).
- Session par cookies avec `@supabase/ssr` : `src/lib/supabase/session.ts` (serveur), `browser.ts` (navigateur, envoi des photos), `src/proxy.ts` (Next 16 : `proxy`, ex-middleware) rafraîchit la session et redirige vers `/admin/login`.
- Le proxy n'est qu'une première barrière : **chaque page admin et chaque Server Action appelle `requireAdmin()`** (`src/lib/admin/auth.ts`, `supabase.auth.getUser()`, jamais `getSession`). Toute nouvelle mutation doit faire de même et valider ses données côté serveur.
- Routes : `/admin/login`, `/admin` (liste, compteurs, recherche, filtres), `/admin/produits/[id]` (édition + photo). Actions dans `src/app/admin/actions.ts`, composants dans `src/components/admin/`.
- `/admin` est noindex/nofollow (metadata, en-tête `X-Robots-Tag`, `robots.txt`), hors sitemap et menu, sans pop-up, panier, barre du bas ni bulle de chat ni écran de chargement.
- Photos : bucket public `product-images`, chemin `products/<slug>-<horodatage>.webp` (`.jpg` si le navigateur ne sait pas encoder en WebP, ex. Safari), réduites à 1200 px et sous 2 Mo avant l'envoi. `image_url` = URL publique, `image_provisional` = false. Le site affiche `image_url` si elle existe, sinon l'image de `products.json`.
- Après chaque enregistrement : `updateTag("catalogue")` (le fetch du catalogue porte ce tag) + `revalidatePath` des pages publiques.

## Admin : création de produit

- `/admin/produits/nouveau` (bouton « + Ajouter un produit » en haut de `/admin`) : même formulaire que l'édition (`ProductForm`, mode création). Produit **masqué par défaut** (`is_active` décoché). Pas de suppression : on masque seulement.
- Server Action `createProduct` : `requireAdmin()`, mêmes validations que `updateProduct` (`lireProduit`), slug généré depuis le nom (`src/lib/slug.ts` : minuscules, sans accents, tirets ; `-2`, `-3`… si pris ; reprise sur conflit 23505), jamais modifiable ensuite. `legacy_id` NULL, `to_verify` false, `image_provisional` false.
- Photo à la création : envoyée avant le produit (fichier nommé d'après le nom saisi), l'adresse revient dans un champ caché et n'est acceptée que si elle pointe vers le bucket `product-images/products/`.
- Marques : le champ propose les marques existantes (liste du site + base) avec saisie libre ; une saisie équivalente (casse, ponctuation) reprend l'écriture existante. Une marque absente de `src/data/brands.ts` obtient une page `/marques/<slug>` automatiquement (`getCatalogue().getBrand / brandsAZ / brandsAvecProduits`).
- Pages générées à la demande : `/produit/[slug]` et `/marques/[slug]` n'ont pas `dynamicParams = false` : un slug créé après le build est rendu à la première visite (puis mis en cache). Un slug inconnu ou masqué appelle `notFound()` → vraie page 404. Ne jamais passer `dynamicParams` à `false` sur ces deux routes.
- Sans photo : `Media` affiche le visuel neutre (marque + nom du produit) sur les cartes et la fiche, jamais d'image cassée.
