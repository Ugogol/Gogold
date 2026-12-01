# Créer une nouvelle machine Gogold

Procédure de bout en bout, tirée de ce que BITE BLOOM a réellement demandé.
Elle ne remplace aucune doc de domaine : chaque étape renvoie à la sienne.

Aucun template Gogold n'existe : on part du sample Stake le plus proche, jamais
d'une copie de BITE BLOOM.

## 1. Branche

```powershell
git switch main
git switch -c feature/<game>
```

## 2. Initialisation, avant la méca et les visuels

Le jeu doit tourner, vide, avec l'identité du studio avant toute DA.

1. Choisir le sample Stake le plus proche (`apps/lines`, `math/games/0_0_*`,
   voir `docs/MECHANICS.md` §5) et créer `apps/<game>` et `math/games/<game>`.
2. Monter les assets du provider, **obligatoires** : barre de contrôle, menu,
   règles et table des gains (fenêtre), menu d'achat, modales Stake, intro
   vidéo du studio (`GoGoldIntro` + `static/assets/video/gogoldIntro.mp4`).
   Montage : `packages/gogold-ui/README.md`.
3. Réserver la place de la barre : plateau au-dessus de
   `gogoldBarBand(stateLayoutDerived)` ; coin haut droit libre (≈ 58 px) pour le
   plein écran ; disposition téléphone debout (`GoGoldBarMobile`).
4. Brancher le vocabulaire social dès le départ (`word(normal, social)`, voir
   `docs/FRONTEND.md`) : BET → PLAY, BUY → GET, PAY → WIN, PAYTABLE → WIN TABLE.
5. Assets provisoires : formes simples, jamais d'assets d'un autre jeu.

## 3. Direction artistique : le prompt de production

Quand le PDF de la mécanique est prêt, le donner à Claude avec le skill
**`gogold-da-prompt`** (`.claude/skills/gogold-da-prompt/`). Il déduit de la
méca la liste COMPLÈTE des assets (symboles, Spine, décors, plateau, panneaux,
police de gains, illustrations du menu d'achat, transitions, fiche audio) et
écrit le prompt à donner à ChatGPT. Le prompt est rangé dans
`source-assets/<game>/da-prompt.md`.

Les livraisons vont dans `source-assets/<game>/` (non versionné, voir
`source-assets/README.md`).

## 4. Contrôle des livraisons, avant intégration

Chaque point ci-dessous a coûté une reprise sur BITE BLOOM.

| Contrôle | Pourquoi | Outil |
| --- | --- | --- |
| Spine en **4.2** (`"spine": "4.2.x"`), clés de rotation `value` | 4.1 écrit en forme 3.8 : rotations annulées sans erreur ; 4.3 : contraintes perdues sans erreur | `tooling/assets/build-spine-pack.py` (`docs/ASSETS.md` §9) |
| Atlas en `pma: false` | `pma: true` fait des aplats magenta dans ce pipeline | `build-spine-pack.py` |
| Textures Spine peintes à ≥ 2× l'affichage | pouvoirs livrés à 0,45× : flous, à remonter | `prepare-spine.py --upscale`, Real-ESRGAN (`docs/ASSETS.md`) |
| Même canevas pour toute une famille, même canevas sur toutes les frames | sinon l'animation saute | `docs/BRIEF_GRAPHISTE.md` §3, §6 |
| Silhouettes pleines (aucun trou derrière le corps) | le Super Wild laissait voir le fond quand le chapeau se soulève | `super-wild-hit.py` (exemple de comblement) |
| Aucun texte peint dans l'image (sauf logo) | panneaux à refaire « vierges » ; le texte doit suivre le vocabulaire social | `win-panel-blank`, `bonus-panel-blank` |
| Décors en couches (ciel, nuages, premier plan) et assez définis | décor livré en 1672 px, étiré en 1440p et Retina | `split-sky-layers.py`, Real-ESRGAN |
| Chiffres de la police de gains réguliers | « x3 2 » : crénage des chiffres irrégulier | `kern-bitmap-font.py` |
| Aucune particule générique | refusé en revue produit : les effets sont des éléments dessinés du monde, ou rien | |

Puis : `node tooling/assets/check-assets.mjs apps/<game>/static/assets`.

## 5. Mécanique et rendu

Ordre et règles : `CLAUDE.md` (« Nouvelle fonctionnalité »), `docs/MATH.md`,
`docs/FRONTEND.md`. Ce que BITE BLOOM a fixé et qui vaut pour toute machine :

- **Math** : même RTP pour tous les modes ; viser les limites 3 étoiles avec
  marge. Le panneau Stake plafonne la CVaR par mise à **700**, notre copie du SDK
  (`utils/rgs_verification.py`) à 800 : viser 700.
- **Modes payants** : achats de Bonus (`buy`) et modes de spin à activer
  (`activate`) passent TOUS par la fenêtre de confirmation avec leur prix
  (exigence de la revue Engine, règle #31 : mode à plus de 2× la mise) ; un
  mode activé se désactive d'un clic, sur place. Chaque offre
  du menu a une illustration (`art`) et un emblème détouré (`emblem`), voir
  `GoGoldBuyBonusMenu`.
- **Textes joueur** : phrases courtes, retours à la ligne plutôt que tirets
  cadratins, « · » ou deux-points en série ; jamais de texte dans les images.
- **Son** : une seule musique à la fois ; les phrases musicales (stings) sont
  coupées à chaque changement d'étape ; toute boucle (rouleaux, décompte) est
  arrêtée dans un `finally` et par le filet du retour au repos. Détails :
  `docs/FRONTEND.md`.
- **Effets** : aucune particule ou lueur générique ajoutée « pour faire riche ».

## 6. Avant soumission

- Definition of Done : `docs/DEFINITION_OF_DONE.md` §4.
- Revue Stake Engine : passer la checklist officielle de revue
  (`https://stake-engine.com/docs-content/prompt.md`) sur le jeu complet.
- Publish files régénérés, vérifiés (`docs/MATH.md`), puis import et capture du
  panneau « Statistics Validation » de Stake.

## Ce que ce document ne fait PAS

Il ne décrit pas une méca, ne fixe aucune taille d'asset (voir
`docs/ASSET_PIPELINE.md`) et n'est pas un template de code.
