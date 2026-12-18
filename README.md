# club-cafe-menu-digital
## Tailles et prix — configuration Google Sheets
Ajouter deux colonnes facultatives à la feuille Produits : `price_m` (taille Moyen) et `price_l` (taille Grand). Formats acceptés : `4,10`, `4.10` ou `4,10 €`. Si une seule colonne est remplie, un seul bouton de taille s'affiche ; si les deux sont vides, aucun choix de taille n'est proposé. Le prix affiché sur la carte reste celui de la colonne `price`.
Les offres sont issues du tableau. Les offres dont le badge indique « exemple » sont identifiées comme démonstrations. La colonne `official` indique si le prix est officiel.

## Allergènes — configuration Google Sheets
Ajouter quatre colonnes à la feuille Produits : `allergens`, `traces`, `allergens_verified`, `allergens_updated`.
Utiliser les identifiants séparés par des virgules : gluten, crustaces, oeufs, poissons, arachides, soja, lait, fruits-a-coque, celeri, moutarde, sesame, sulfites, lupin, mollusques.
Utiliser `aucun` uniquement si l'absence déclarée a été vérifiée. Une cellule vide signifie information inconnue. Après contrôle des fiches fournisseurs, recettes et risques de traces, saisir TRUE et la date ISO (AAAA-MM-JJ). Ne pas valider une formule ou un produit à options sans contrôler toutes les variantes. Les sulfites sont à déclarer selon le seuil réglementaire applicable. Conserver les fiches détaillées (notamment céréales et fruits à coque concernés) à disposition du personnel. Les données non vérifiées sont exclues des résultats filtrés. Les informations mises en cache peuvent être anciennes : confirmer auprès du personnel. Le tableau est accessible depuis l'accueil et Infos. Le filtre agit sur le tableau, pas sur la carte principale. La date de vérification doit être une date réelle, non future ; au-delà de 180 jours (constante `CC_AL_MAX_AGE_DAYS` dans `js/allergens.js`), la fiche repasse automatiquement « À vérifier ». `allergens_verified` n'est accepté que sous forme booléenne (TRUE/oui/1… dans la feuille, converti par `sheet.js` et `sync-sheet.mjs`).

## Architecture — lecture du Google Sheet
La logique CSV → produits/catégories est dans **`js/sheet-core.js`** (une seule copie). Elle est utilisée par le site (`js/sheet.js`) et par `scripts/sync-sheet.mjs`. Pour changer une colonne ou une règle de nettoyage, modifier uniquement `sheet-core.js`.

## Déploiement et maintenance

Voir [README-AR.md](README-AR.md) pour le guide arabe. Déployer l’ensemble des fichiers en gardant `index.html` à la racine du site. Les modules sont des scripts classiques chargés dans l’ordre du document et ne nécessitent aucune compilation.

- `js/catalog.js` regroupe les catégories et les fiches de la liste. `js/detail.js` gère les fiches détaillées et les tailles.
- `js/search.js`, `js/favorites.js`, `js/navigation.js` et `js/storefront.js` gèrent la recherche, les favoris, la navigation et la boutique. `js/app.js` initialise les vues et les interactions des galeries.
- `js/sheet.js` tente la mise à jour en ligne et limite le cache local à 24 heures. La date de l’instantané initial provient de la date du fichier dans l’archive. Les synchronisations suivantes actualisent cette date lorsque les données changent.
- `js/data.js` conserve trois menus illustrés sans prix si les autres sources sont indisponibles. L’option `?nosheet` utilise l’instantané fourni sans appeler les feuilles.
- `js/media.js` et `sw.js` gèrent le chargement des visuels et le mode hors connexion. Après modification des WebP, exécuter `node scripts/thumbnails.mjs` avec ImageMagick 7. Le manifeste et les miniatures sont déjà fournis.
- Pour tester la version fournie, utiliser `node --test tests/menu.test.mjs` et `python3 tests/browser.py` avec Playwright et Chromium. Le navigateur intercepte les appels externes.
