# tooling/assets

Outils de **fabrication et de vérification** des assets Gogold.

Le processus complet est décrit dans [`docs/ASSET_PIPELINE.md`](../../docs/ASSET_PIPELINE.md).
Les conventions de nommage sont dans [`docs/ASSETS.md`](../../docs/ASSETS.md).

## Checker / transformation — la distinction

| | Fait quoi | Ce dossier |
| --- | --- | --- |
| **Checker** | lit, mesure, signale — ne modifie rien | `check-assets.mjs` |
| **Transformation** | produit ou convertit des fichiers | TexturePacker (outil externe), Spine, encodage audio |

Aucun script Gogold ne convertit d'assets en masse. La transformation reste
manuelle et outillée, pour garder le contrôle sur la qualité visuelle.

## check-assets.mjs

Mesure un dossier d'assets runtime et signale ce qui n'a rien à y faire.

```powershell
node tooling/assets/check-assets.mjs apps/lines/static/assets
node tooling/assets/check-assets.mjs apps/lines/static/assets --json
```

Node >= 22, aucune dépendance.

### Ce qu'il produit

```text
RUNTIME ASSETS SIZE      poids total + nombre de fichiers
Poids par dossier        audio / fonts / spines / sprites
Poids par extension      .webp .png .mp3 …
10 fichiers les plus lourds
Formats rencontrés
Validation runtime       masters, fichiers temporaires, dossiers hors convention
```

### Codes de sortie

```text
0   aucun fichier interdit
1   master (.psd .aep .blend .wav …) ou fichier temporaire (.tmp .bak …) détecté
2   argument ou dossier invalide
```

Utilisable comme garde-fou avant publication.

### Ce qu'il ne fait pas

Il **ne supprime, ne déplace, ne convertit et ne compresse rien**. Il lit, il
analyse, il signale. Les corrections sont faites à la main.

Il ne juge pas la qualité visuelle, ne vérifie pas le contenu des atlas, et ne
mesure pas le build final (voir `docs/ASSET_PIPELINE.md` → *Final build
measurement*).

## texturepacker/

Preset validé pour produire des atlas consommables par le frontend Stake.
Voir [`texturepacker/README.md`](texturepacker/README.md).

## `merge-spine-packs.py`

Réunit plusieurs packs Spine livrés pour un MÊME squelette (une animation par
pack) en un seul : refuse si `skeleton`, `bones`, `slots` ou `skins` diffèrent,
retire les clés qu'une interpolation linéaire restitue (`--tolerance`), compacte
les déformations et peut ajouter une boucle de repos `breathe` (`--breathe`).
Encodage runtime ensuite avec `build-spine-pack.py`. Exemple complet dans
l'en-tête du script (Vorax de BITE BLOOM).

Le même arrondi (`rounder`) sert à `premium-spine.py` (le pack livrait jusqu'à
18 décimales : JSON du premium « pod » 864 → 666 Ko).

⚠️ Les coordonnées de texture (`uvs`) et les temps (`time`) gardent 6
décimales (`PRECISE_KEYS`) : arrondies avec le reste, elles pixelisaient décor,
cadre et Vorax en gros blocs.

## `upscale-spine-page.py`

Agrandit la page d'un pack Spine d'une seule page (Real-ESRGAN ×4 puis Lanczos)
et réécrit l'atlas à la même échelle ; squelette et taille d'affichage
inchangés. Décors jour / nuit et ancien cadre animé de BITE BLOOM (×1,5).

## `split-sky-layers.py`

Découpe un décor peint en ciel / nuages mobiles / premier plan. Plus utilisé
par BITE BLOOM depuis les décors Spine livrés ; gardé pour un décor fixe à
animer. Pour un nuage
qui DÉRIVE, utiliser `"opaque": true` dans le spec (corps plein, bord fondu,
aucun trou) et ne choisir que des nuages ENTIERS. `"ground_from"` évite qu'un
nuage coloré soit pris pour du relief. Contrôle : simuler la dérive (couches composées à plusieurs instants) et
vérifier les recouvrements.
