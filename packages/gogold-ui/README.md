# gogold-ui — barre de contrôle et menus GoGold

La barre « provider » de GoGold : identique sur toutes les machines, elle
identifie le studio. Design : kit « control-bar » v2 (archive :
`source-assets/gogold-ui/control-bar-v2/`) — ⚠️ pas encore validé par Stake
Engine. Ancienne barre : `source-assets/gogold-ui/kit-original/`.

**Finition (2026-11-27)** : la barre plate (noir translucide, filet blanc) a
été jugée « poor UI ». Boutons en matière — corps en dégradé prune, reflet,
ombre portée, contour OR (signature du studio ; le turquoise reste la couleur
des états actifs) —, Spin mis en avant : seul bouton DORÉ (corps or, flèches prune, reflet qui le traverse, double anneau qui pulse ; `THEME.spin`), plaque commune
derrière BALANCE · WIN · BET. Réglages : `THEME.body` … `THEME.plate`
(`theme.ts`), dessin `material` (`draw.ts`).

**Besoin de partage démontré** : décision produit — chaque jeu GoGold porte
cette barre et ces menus. C'est la seule raison d'exister de ce package.

## Ce qu'il fait

C'est un **habillage** de l'UI du Web SDK Stake (`components-ui-pixi`,
`components-ui-html`), pas une UI parallèle :

| Pièce | Fichier | Rôle |
| --- | --- | --- |
| `GoGoldUiSkin` | `src/GoGoldUiSkin.svelte` | pose `setContextUiSkin` : dessin des pièces (boutons inclinés, Spin aux deux flèches animées, BUY turquoise à reflet, lignes des fenêtres) et dispositions pour les quatre layouts |
| `GoGoldBar` | `src/GoGoldBar.svelte` | bureau, tablette (une rangée), petite scène couchée (deux groupes le long des bords) ; menu |
| `GoGoldBarMobile` | `src/GoGoldBarMobile.svelte` | téléphone debout : BALANCE · WIN · BET en haut, BUY · auto · SPIN · réglages en bas ; fenêtre des réglages (Turbo, son, réglages du son, gains, règles, plein écran) |
| `BarFields` | `src/BarFields.svelte` | BALANCE · WIN · BET : libellés, montants de Stake, pastille de mise à chevron (menu des mises Stake), jauge, cadre d'un mode de spin actif (`SpecialBetFrame`) |
| `BetSlider` | `src/BetSlider.svelte` | jauge de mise par paliers de la session (`setBetAmount`), verrouillée pendant un tour et l'Auto |
| `MenuPanel` | `src/MenuPanel.svelte` | fenêtre du kit : ses lignes SONT les boutons de Stake (`MenuRow`) ; plus Full screen |
| `RowFace` | `src/RowFace.svelte` | dessin d'une ligne de fenêtre (libellé, interrupteur ou icône) |
| `GoGoldBuyBonusMenu` | `src/GoGoldBuyBonusMenu.svelte` | contenu de la modale d'achat Stake : modes de spin à activer en tête (turquoise, activation sans confirmation, désactivation au même endroit), puis achats de Bonus ; volatilité, prix, sélecteur de mise |
| `GoGoldInfoCard` | `src/GoGoldInfoCard.svelte` | fenêtre des règles et de la table des gains du jeu (`<Modals>` → `gameRules` / `payTable`), DA GoGold ; variables `--gg-*` pour le contenu |
| `GoGoldIntro` | `src/GoGoldIntro.svelte` | vidéo d'intro du studio à l'ouverture, par-dessus le chargement ; muette, passable d'un appui, s'efface seule si elle ne démarre pas |
| `gogold-modals.css` | `src/gogold-modals.css` | modales Stake (auto, réglages, mises, confirmation) au style `bar-pop` du kit |
| `geometry.ts` | | mesures du kit en u (`KIT`) et placement des trois dispositions (`placeBar`) |
| `parts.ts`, `stateBar` | | forme de chaque bouton, transmise de la disposition au dessin |
| `gogoldBarBand` | `src/band.ts` | hauteur occupée par la barre, pour placer le plateau au-dessus (0 en petite scène couchée) |
| `gogoldSideBand` | `src/band.ts` | largeur occupée de chaque côté en petite scène couchée, pour que le plateau ne passe pas sous les montants (0 sinon) |
| `gogoldUiAssets` | `src/assets.ts` | point de montage des textures du kit — vide aujourd'hui, la barre est dessinée |

Comment une pièce rectangulaire tient dans un bouton Stake carré : la
disposition pose le bouton à l'échelle `hauteur / UI_BASE_SIZE` et décrit sa
forme dans `stateBar.shapes` ; la pièce dessine `taille × aspect` sur `taille`.
La zone d'appui est ce que la pièce dessine (Pixi teste la géométrie) : aucune
modification de Stake n'a été nécessaire.

Juridiction (`stateConfig.jurisdiction`) : Turbo masqué si `disabledTurbo`,
Auto si `disabledAutoplay`, BUY si `disabledBuyFeature` ou en replay, Full
screen si `disabledFullscreen`. Vocabulaire social : PLAY, GET, Win table.

## Ce qu'il ne fait PAS

- aucune logique de jeu : pari, Auto, Turbo, mises, achat, raccourcis et
  modales restent ceux du SDK (les boutons sont les composants Stake) ;
- aucun client RGS, aucune machine d'état, aucun moteur audio ;
- aucun contenu de jeu : règles, table des gains, illustrations et textes des
  offres d'achat sont fournis par chaque jeu.

## Monter la barre dans un jeu

```svelte
<!-- Game.svelte -->
<GoGoldUiSkin>
	<UI>{#snippet gameName()}…{/snippet}{#snippet logo()}{/snippet}</UI>
</GoGoldUiSkin>

<Modals>
	{#snippet buyBonus(content)}
		<GoGoldBuyBonusMenu {...content} offers={OFFRES_DU_JEU} />
	{/snippet}
</Modals>
```

```ts
// assets.ts
import { gogoldUiAssets } from 'gogold-ui';
export default { ...gogoldUiAssets /* , assets du jeu */ };
```

Intro du studio, dans `routes/+layout.svelte`, hors d'`Authenticate` :

```svelte
<GoGoldIntro />
```

La vidéo est un asset statique du jeu : copier `gogoldIntro.mp4` de
`apps/bite-bloom/static/assets/video/` dans `static/assets/video/` du nouveau
jeu (pas d'import Vite : le build l'intégrerait en `data:`). Format :
`docs/ASSETS.md` § 2.

Plateau : réserver `gogoldBarBand(stateLayoutDerived)` (unités standard) au
bas de l'écran, et `gogoldSideBand(stateLayoutDerived)` de chaque côté en petite
scène couchée (exemple : `apps/eye-see-you`). Exemple complet : `apps/bite-bloom` (`Game.svelte`,
`game/betModes.ts` → `BUY_OFFERS`, `game/stateGame.svelte.ts` → `gameBarBand`).

Divergences Stake utilisées : `docs/FRONTEND.md` § « Habiller l'UI Stake ».
