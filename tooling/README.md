# Gogold Tooling

Scripts et outils servant à automatiser le développement des jeux Gogold.

## Contenu

- [`assets/`](assets/) — mesure et validation des assets runtime, preset
  TexturePacker. Voir [`docs/ASSET_PIPELINE.md`](../docs/ASSET_PIPELINE.md).
- [`chatgpt-skills/slot-symbol-pack/`](chatgpt-skills/slot-symbol-pack/) —
  skill à donner à ChatGPT : il peint un symbole, le rigge en Spine 4.2 (idle,
  land, win, clear), le contrôle et livre le pack. Le dossier se zippe tel quel.
  Ce pack est une LIVRAISON : il passe ensuite par la chaîne de
  `docs/ASSET_PIPELINE.md` (réduction, WebP, `assets.ts`) comme tout asset.
- [`chatgpt-skills/slot-symbol-layers/`](chatgpt-skills/slot-symbol-layers/) —
  second skill ChatGPT, complément du premier : découpe un symbole en calques
  et fait peindre ce que chaque pièce cache (inpainting), sans jamais remplacer
  un pixel d'origine visible. Ses calques se branchent dans `slot-symbol-pack`
  (`LAYERS`) pour un Spine où les pièces s'ouvrent vraiment.

Exemples futurs :

- compression des images
- validation des noms de fichiers
- création automatique d'un nouveau jeu
- validation avant publication Stake

## Statut

Seul l'outillage assets est implémenté. Le reste réserve l'emplacement et
documente son rôle.

## Ce que ce dossier ne fait PAS

Il ne contient pas de code embarqué dans le bundle livré au joueur. Les outils
servent à fabriquer et vérifier les jeux, jamais à les exécuter.
