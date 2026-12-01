# Reproduire les exports

Les exports sont déjà disponibles dans `pack/runtime`. Ces étapes servent seulement à les modifier ou à reproduire les contrôles.

Depuis la racine de ce dossier, avec Node/npm, Python 3 et ffmpeg installés :

```sh
npm install
python -m pip install Pillow numpy scipy fonttools brotli
python tools/build-symbols.py
python tools/build-plant.py
python tools/build-font.py
node tools/poses.mjs --export
python tools/render-poses.py
node tools/build-preview.mjs
node tools/check-motion.mjs
node tools/check-preview.mjs
node tools/check-fx.mjs
node tools/check-win-presenter.mjs
python tools/check-files.py
node tools/export-video.mjs
python tools/render-video.py
```

Le MP4 est écrit dans `../deliverables/`. Les textes de diagnostic dans les planches et le MP4 utilisent DejaVu Sans (une police système disponible dans l’environnement de production) ; adapter son chemin dans les scripts de rendu sur une autre machine. Le jeu utilise les fichiers de police fournis, pas DejaVu Sans.

Les planches de reconstruction et le TTF sont conservés comme entrées : aucune requête de génération d’images ou téléchargement de police n’est nécessaire pour refaire les exports. `export-video.mjs` crée un fichier temporaire compressé dans `pack/validation` ; ce fichier n’est pas un asset du jeu et n’est pas inclus dans la livraison.
