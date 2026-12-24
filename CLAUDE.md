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
- Le proxy n'est qu'une première barrière : **chaque page admin et chaque Server Action appelle `requireRole()`** (`src/lib/admin/auth.ts`, `supabase.auth.getUser()` + rôle, jamais `getSession`). Toute nouvelle mutation doit faire de même et valider ses données côté serveur.
- Routes : `/admin/login`, `/admin` (liste, compteurs, recherche, filtres), `/admin/produits/[id]` (édition + photo). Actions dans `src/app/admin/actions.ts`, composants dans `src/components/admin/`.
- `/admin` est noindex/nofollow (metadata, en-tête `X-Robots-Tag`, `robots.txt`), hors sitemap et menu, sans pop-up, panier, barre du bas ni bulle de chat ni écran de chargement.
- Photos : bucket public `product-images`, chemin `products/<slug>-<horodatage>.webp` (`.jpg` si le navigateur ne sait pas encoder en WebP, ex. Safari), réduites à 1200 px et sous 2 Mo avant l'envoi. `image_url` = URL publique, `image_provisional` = false. Le site affiche `image_url` si elle existe, sinon l'image de `products.json`.
- Après chaque enregistrement : `updateTag("catalogue")` (le fetch du catalogue porte ce tag) + `revalidatePath` des pages publiques.

## Admin : création de produit

- `/admin/produits/nouveau` (bouton « + Ajouter un produit » en haut de `/admin`) : même formulaire que l'édition (`ProductForm`, mode création). Produit **masqué par défaut** (`is_active` décoché). Pas de suppression : on masque seulement.
- Server Action `createProduct` : `requireRole()`, mêmes validations que `updateProduct` (`lireProduit`), slug généré depuis le nom (`src/lib/slug.ts` : minuscules, sans accents, tirets ; `-2`, `-3`… si pris ; reprise sur conflit 23505), jamais modifiable ensuite. `legacy_id` NULL, `to_verify` false, `image_provisional` false.
- Photo à la création : envoyée avant le produit (fichier nommé d'après le nom saisi), l'adresse revient dans un champ caché et n'est acceptée que si elle pointe vers le bucket `product-images/products/`.
- Marques : le champ propose les marques existantes (liste du site + base) avec saisie libre ; une saisie équivalente (casse, ponctuation) reprend l'écriture existante. Une marque absente de `src/data/brands.ts` obtient une page `/marques/<slug>` automatiquement (`getCatalogue().getBrand / brandsAZ / brandsAvecProduits`).
- Pages générées à la demande : `/produit/[slug]` et `/marques/[slug]` n'ont pas `dynamicParams = false` : un slug créé après le build est rendu à la première visite (puis mis en cache). Un slug inconnu ou masqué appelle `notFound()` → vraie page 404. Ne jamais passer `dynamicParams` à `false` sur ces deux routes.
- Sans photo : `Media` affiche le visuel neutre (marque + nom du produit) sur les cartes et la fiche, jamais d'image cassée.

# Commandes

- **Interrupteur** : `CHECKOUT_PRET` dans `src/lib/checkout.ts` (à `false` tant que la commande n'est pas validée par le propriétaire : ne jamais l'activer sans demande). À `false` : le panier affiche le bouton inactif « Commander — Bientôt disponible », `/commande` redirige vers `/panier` et la Server Action `passerCommande` refuse.
- Même à `true`, la commande n'est possible que si le catalogue vient de Supabase (`getCatalogue().fromDatabase`) : le repli `products.json` n'a pas d'uuid produit → message « Commande momentanément indisponible, contactez-nous ».
- Flux : `/commande` (`CheckoutForm`) → Server Action `src/app/commande/actions.ts` → `supabase.rpc('create_order', …)` avec la clé publishable. **Le navigateur n'envoie que `{product_id, quantity}` : jamais de prix** ; la fonction Postgres recalcule prix, total et stock. Champ piège `website` (rempli = commande ignorée sans erreur visible). Les erreurs de la fonction sont traduites en français (`messageErreur`).
- Anti-robot Cloudflare Turnstile : widget `src/components/checkout/Turnstile.tsx` (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, script chargé sur `/commande` seulement, managed, français ; le bouton reste désactivé sans jeton ; expiration / erreur → remise à zéro + « Vérification expirée, réessayez »). Jeton vérifié dans `passerCommande` **avant `create_order`** par `src/lib/turnstile.ts` (`TURNSTILE_SECRET_KEY`, serveur uniquement, IP du client envoyée si disponible). Jeton refusé ou Cloudflare injoignable → « Vérification anti-robot échouée, réessayez ». **Clé secrète absente : hors production la commande passe ; en production elle est refusée (« Commande momentanément indisponible »).** Ne protège que le formulaire du site, pas un appel direct à `create_order`.
- **Verrou serveur** : `create_order(p_name, p_phone, p_address, p_notes, p_items, p_gate)`. `p_gate` = `ORDER_GATE_SECRET` (serveur uniquement, jamais `NEXT_PUBLIC_`), lu dans `passerCommande` ; absente → refus « Commande momentanément indisponible » en production, message explicite en développement. La **base applique elle-même** 5 commandes / heure / téléphone et 60 / heure au total ; erreurs « Trop de commandes », « Service sature », « Acces refuse » traduites dans `messageErreur` (« Acces refuse » journalisé côté serveur, sans le secret). Pas de limite en mémoire côté site (`rate-limit.ts` supprimé). Ne pas modifier la signature sans mettre à jour l'action.
- Confirmation : `/commande/merci` lit un cookie httpOnly court (numéro + total renvoyés par la base), vide le panier (`ClearCart`), noindex ; sans cookie → redirection vers `/`. `/commande` est dans `robots.txt` (Disallow).
- Le panier garde `productId` (uuid) par ligne (`Product.uuid`, présent seulement si le catalogue vient de la base).
- **Admin commandes** (`requireRole()` partout, noindex) : `/admin/commandes` (liste, filtres statut, recherche nom/téléphone), `/admin/commandes/[id]` (détail, Appeler `tel:`, WhatsApp `wa.me`, statut / paiement / mode via `updateOrder`, pas de suppression), `/admin/clients` et `/admin/clients/[phone]` (regroupement par téléphone au format international, total dépensé hors annulées). Pastille « nouvelles commandes » dans le menu (`AdminNav`) et sur `/admin`. Libellés, statuts et `numeroInternational()` : `src/lib/admin/orders.ts`.

# Tableau de bord et exports (admin)

- `/admin/tableau-de-bord` (premier onglet) : période Aujourd'hui / 7 jours / 30 jours / Ce mois / Personnalisée (`src/lib/admin/periode.ts`, fuseau Africa/Porto-Novo = UTC+1 fixe, bornes UTC `[debut, fin[`), chiffres calculés par `src/lib/admin/stats.ts`, barres CSS (aucune bibliothèque de graphique).
- **Chiffre d'affaires** = somme de `total_xof` des commandes qui `compteDansCA()` (`src/lib/admin/orders.ts`) : **ni `cancelled`, ni `payment_status` `refunded` ou `failed`**. Payé = `paid` ; à encaisser = `unpaid`. Les commandes non annulées remboursées / échouées sont affichées à part (« Remboursées / échouées » : nombre et montant). La même règle s'applique au panier moyen (CA / commandes comptées), aux classements de produits, aux clients nouveaux / récurrents, au « total dépensé » des clients et aux exports. Nouveau client = premier achat (hors annulées) dans la période, récurrent = avait déjà acheté avant ; clients identifiés par téléphone (`numeroInternational`).
- Exports : `/admin/export/[type]` (`commandes`, `lignes`, `clients`, `produits`), route protégée par `requireRole()` ; `commandes` et `lignes` suivent `?p=perso&debut=&fin=` et appliquent la règle du chiffre d'affaires (sauf avec `&inclure=tout`, qui ajoute annulées, remboursées et échouées ; colonnes Statut et Paiement toujours présentes). `clients` : total dépensé selon la même règle. CSV Excel français : `;`, UTF-8 + BOM, CRLF, dates `jj/mm/aaaa hh:mm` (`src/lib/admin/csv.ts` neutralise les formules `=`/`@`… des textes saisis par les clients).
- **Limite Supabase** : l'API renvoie 1 000 lignes au maximum par requête, même avec `.limit(5000)`. Toute lecture potentiellement longue (commandes, clients, exports) passe par `lirePages()` (`src/lib/admin/data.ts`, `.range()` + tri stable).
- `src/app/admin/(panel)/loading.tsx` : squelette pour tout le panneau admin. Boutons de formulaire : état d'attente (`pending`).

# Rôles : admin et équipe (staff)

- Table `public.user_roles(user_id, role)` : `admin` ou `staff` (jamais modifiée depuis le site ; chacun lit sa propre ligne). RLS : admin = tout ; staff = lecture et mise à jour des commandes, lecture des lignes de commande, rien d'autre.
- `requireRole(...rôles)` (`src/lib/admin/auth.ts`) remplace `requireAdmin()` : `getUser()` + lecture du rôle, **une seule fois par requête** (`cache()` React). Sans session → `/admin/login`. Connecté **sans rôle** → `/admin/sans-acces` (route qui efface la session) → `/admin/login?e=1` avec « Identifiants incorrects » (la Server Action `login` refuse aussi ces comptes). Rôle non autorisé → `/admin/commandes`.
- **Réservé à l'admin** (`requireRole("admin")`) : `/admin` (produits), `/admin/produits/nouveau`, `/admin/produits/[id]`, `/admin/tableau-de-bord`, `/admin/export/[type]`, et les Server Actions `updateProduct`, `createProduct`, `setProductImage`. **Admin ou équipe** (`requireRole("admin", "staff")`) : `/admin/commandes`, `/admin/commandes/[id]`, `/admin/clients`, `/admin/clients/[phone]`, action `updateOrder`. Toute nouvelle page, action ou route doit choisir son rôle explicitement ; le menu (`AdminNav`) ne remplace jamais ce contrôle.
- Le rôle (Administrateur / Équipe) s'affiche à côté de « Se déconnecter ».

## Ajouter un membre d'équipe

1. Supabase → **Authentication** → **Users** → **Add user** : e-mail et mot de passe, cocher **Auto Confirm User**.
2. **SQL Editor** :

```sql
insert into public.user_roles (user_id, role)
select id, 'staff' from auth.users where email = 'adresse@exemple.com';
```

Pour un second administrateur : même requête avec `'admin'` au lieu de `'staff'`. Pour retirer l'accès : `delete from public.user_roles where user_id = (select id from auth.users where email = '…');` (le compte sans rôle est refusé à la connexion).
