# Scène des pouvoirs — livraison « STARE_BACK_Runtime »

Fichiers repris TELS QUELS de la livraison du 2026-12-02 (dossier
`STARE_BACK_Runtime`, `src/scene/` et `assets/scene/`) :

| Fichier | Rôle |
| --- | --- |
| `follets.mjs` | contrôleur : poses des yeux, vols des quatre follets, impacts |
| `oracle-pose.mjs` | regard, paupières et palettes des yeux |
| `fond-pixi.mjs`, `material.mjs` | maillage et shader WebGL du fond codé |
| `oracle_config.json`, `palettes.json` | réglages du contrôleur et des quatre palettes |

Assets runtime : `static/assets/spines/scene/` (yeux, follets, atlas partagé) et
`static/assets/sprites/scene/fond-matiere.webp` (fond codé : ne jamais le
recompresser ni lui appliquer de profil sRGB).

Ne pas modifier ces modules pour un besoin du jeu : les brancher depuis
`components/Scene*.svelte` et `game/stateScene.svelte.ts`. Une nouvelle
livraison les remplace en entier.

## Correspondance des noms

La livraison garde d'anciens noms de pouvoirs. Le document de conception fait foi.

| Couleur (livraison) | Pouvoir (conception) |
| --- | --- |
| `corail` | Braise : Wild + multiplicateur |
| `menthe` | Scission : case coupée en deux occurrences |
| `bleu_or` | Contrechamp : lecture inverse depuis une case de la colonne 5 |
| `violet` | repos |

## Repère

Repère logique de 1670 × 932, y vers le bas. Les cibles des follets sont des
centres de case convertis dans ce repère (`stateScene.svelte.ts`).

Spine : squelettes exportés en 4.2.120, chargés par le runtime 4.2.74 du dépôt
(`packages/pixi-svelte`). Même version majeure 4.2.
