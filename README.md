# Mon Suivi Fixe (PWA Open Source)

Application web mobile-first (Progressive Web App) sans dépendance externe pour suivre ses dépenses et recettes fixes mensuelles, les pointer au fil des prélèvements et comparer le reste à prélever avec son solde bancaire.

## Fichiers du projet
- `index.html` : Interface mobile-first et styles intégrés.
- `app.js` : Logique Débit/Crédit, calculs en direct, sauvegarde locale (`localStorage`) et Import/Export JSON & CSV.
- `manifest.json` : Configuration PWA pour l'installation sur écran d'accueil iOS et Android.
- `sw.js` : Service Worker permettant l'utilisation 100 % hors ligne.
- `icon.svg` : Icône vectorielle de l'application.

## Déploiement gratuit sur GitHub Pages
1. Créez un nouveau dépôt public sur GitHub (ex. `suivi-fixe`).
2. Importez ces 5 fichiers à la racine du dépôt (`Add file > Upload files`).
3. Allez dans **Settings > Pages**, choisissez la branche `main` (`/root`) et cliquez sur **Save**.
4. Ouvrez l'URL générée (`https://votre-pseudo.github.io/suivi-fixe/`) sur votre téléphone (Safari sur iPhone, Chrome sur Android) et sélectionnez **Sur l'écran d'accueil** / **Installer l'application**.
