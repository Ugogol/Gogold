# Catalogue des assets d'une machine Gogold

Référence de l'inventaire. **TOUJOURS** : entre dans tout prompt. Une ligne à
condition n'entre que si la fiche méca rend la condition vraie. Les tailles sont
celles des fichiers LIVRÉS (l'intégration réduit ensuite) ; elles viennent de ce
que BITE BLOOM a dû refaire quand elles étaient plus petites.

## Fourni par le provider : ne jamais demander

Barre de contrôle, bouton Spin, plaque BUY, boutons Auto / Turbo / son / menu /
plein écran, sélecteur de mise, menu, cadre des règles et de la table des gains,
menu d'achat (cartes, prix, volatilité), modales Stake. Tout vient de
`packages/gogold-ui`. La composition doit seulement leur laisser la place :
bande basse (≈ 16 % de la hauteur en 16:9), coin haut droit libre.

## 1. Identité — TOUJOURS

| Asset | Spécification |
| --- | --- |
| `styleBible` | planche : palette (8 à 12 couleurs en hex), lumière, matières, épaisseur de trait, rendu des créatures et des objets, 3 symboles d'essai ; livrée et validée AVANT tout le reste |
| `logo` | transparent, 4096 px de large, version empilée + version horizontale `logoHorizontal` ; seul asset qui porte du texte |
| `keyArt` | 3840 × 2160 sans texte, zone libre en haut à gauche pour le logo ; + `keyArtPortrait` 2160 × 3840 |
| `loadingBackground` | 3840 × 2160 sans texte (peut dériver du keyArt) |
| `loadingPlate` | plaque vierge pour le texte « PRESS TO PLAY », 1600 × 400, transparent |
| `loadingBar` | cadre + remplissage de la barre de chargement, séparés, 1600 × 120, transparents |
| `coverTile` | vignette de lobby, sans texte hors logo ; formats exacts à confirmer dans la documentation de soumission Stake |

## 2. Décor — TOUJOURS

| Asset | Spécification |
| --- | --- |
| `backgroundBase` en couches | 3840 × 2160 : `sky` (opaque), `far`, `mid`, `front` (transparents), plus chaque nuage ou élément mobile en PNG séparé ; la composition doit rester lisible recadrée au centre en 9:16 |
| `backgroundBonus` en couches | si la méca a un Bonus ou des Free Spins : même découpe, ambiance de Bonus |
| `backgroundPortrait` | seulement si le recadrage 9:16 du décor ne fonctionne pas |

## 3. Plateau — TOUJOURS

| Asset | Spécification |
| --- | --- |
| `boardFrame` | cadre seul, centre transparent, proportions EXACTES de la grille (colonnes × lignes) + épaisseur du cadre ; côté le plus long 3072 px |
| `cell` | fond d'une case, 1024 × 1024 |
| `cellWinFrame` | contour de case gagnante, 1024 × 1024, centre transparent |
| `boardFrameBonus` | si l'ambiance du Bonus change le plateau |

## 4. Symboles — TOUJOURS

Canevas commun 1024 × 1024 pour TOUS les symboles, dessin à ~86 % du canevas,
centré. Bas = formes simples ; hauts = plus imposants ; spéciaux = silhouette
distincte. Différenciés par la FORME, pas seulement la couleur (lisibles à 90 px).

| Asset | Animations Spine (noms exacts, durées) |
| --- | --- |
| un `low<Name>` par symbole bas | squelette commun `symbolsLow` avec une skin par symbole : `idle` 3 à 4 s en boucle (mouvement à 10–15 % d'amplitude), `land` 0,4 s, `win` 0,6 s, `clear` 0,35 s |
| un `high<Name>` par symbole haut | un squelette par symbole, canevas 1254 : `idle` 3,6 s boucle, `land` 0,4 s, `win` 1,8 s (le moment fort du symbole), `clear` 0,36 s |
| `wild` | squelette propre : `idle`, `land`, `win`, `clear` + séquence `wildHit_000…` 60 i/s, 1,2 s, canevas 512 si le Wild a un geste fort |
| chaque symbole : pose fixe | PNG de la pose de repos, même canevas (sert à la table des gains et aux illustrations) |

Conditions :

| Condition (fiche méca) | Ajout |
| --- | --- |
| scatter | `scatter` : `idle`, `land`, `anticipation` 1,8 s boucle, `win`, `trigger` 1,2 s |
| variante de Wild (Super, Expanding…) | symbole à part entière, silhouette différente, mêmes animations + son geste propre |
| Wild qui se déplace ou saute | `hop` 0,4 s (départ et arrivée lisibles) |
| symbole qui se transforme | `transform` 0,6 s, de la pose A à la pose B |
| symbole collecté, à valeur, mystère | `reveal` 0,6 s + plaque de valeur vierge |
| symbole géant (2×2, 3×3) | canevas multiple exact du canevas commun |

## 5. Mécaniques — selon la fiche

| Condition | Assets |
| --- | --- |
| cascade / tumble | `clear` de chaque symbole (déjà ci-dessus) ; débris DESSINÉS du thème (feuilles, éclats…) en 4 à 6 PNG 256 px, seulement s'ils font partie du monde |
| multiplicateurs de case ou de grille | `multiplierRing` 512 × 512 en gris très clair neutre (il est teinté par le code selon la valeur), sans chiffre ; `multiplierUp` Spine 0,5 s si l'anneau réagit |
| multiplicateur global | plaque vierge `multiplierPlate` + Spine `multiplierHit` 0,8 s |
| jauge, charge, compteur de collecte | une image par état (vide, chaque palier, plein) au même canevas, ou un Spine `meterFill` avec une animation par palier |
| pouvoirs, features aléatoires | par pouvoir : illustration d'annonce `power<Name>` 1254 × 1254 transparente + Spine `power` 3 à 4 s si la pose s'anime |
| personnage, mascotte | Spine `character<Name>` : `idle` 4 s, `tension` 1,8 s, `react` 1 s, `celebrate` 2 s, `bonus` en boucle ; textures à 2× leur affichage |
| anticipation, quasi-déclenchement | `anticipationFrame` (contour de colonne ou de plateau) + Spine `anticipation` 1,8 s boucle |
| Bonus / Free Spins | `transitionBonus` Spine plein écran 1920 × 1080, 3 s, écran ENTIÈREMENT couvert de 1,0 à 1,8 s (couvre aussi le 9:16) ; `bonusIntroPanel`, `bonusOutroPanel`, `freeSpinCounterPlate` VIERGES |
| retrigger | `retriggerBadge` vierge + Spine `retrigger` 1 s |
| plusieurs niveaux de Bonus (Super Bonus…) | variante de décor ou de cadre par niveau + emblème distinct |
| roue, carte, pick'em, mini-jeu | chaque élément interactif en pose fixe + Spine par état (repos, survol, choisi, révélé) |

## 6. Gains — TOUJOURS

| Asset | Spécification |
| --- | --- |
| `winPanel` | panneau vierge (aucun mot), 2400 × 1200, transparent |
| `winFont` | police bitmap des gains : glyphes PNG séparés, MÊME hauteur de canevas (512), même ligne de base ; chiffres 0–9 à CHASSE FIXE ; `. , x × + $ € £ %` ; lettres A–Z pour BIG WIN, SUPER WIN, MEGA WIN, EPIC WIN, MAX WIN, FREE SPINS, TOTAL |
| `winTiers` | si les paliers ont chacun un habillage : une variante de cadre par palier (big, super, mega, epic, max), vierge |
| `maxWinPanel` | si le jeu a un plafond de gain annoncé : variante du panneau |

## 7. Menu d'achat et modes — selon les offres du PDF

Les cartes sont dessinées par `gogold-ui` ; le jeu fournit les images.

| Condition | Assets |
| --- | --- |
| chaque achat de Bonus | `offer<Name>Art` 1200 × 1100, sujet centré, le bas (28 %) se fond ; `offer<Name>Emblem` transparent 1024 × 1024 (souvent le symbole qui déclenche) |
| chaque mode de spin à activer (ante, mise spéciale) | les deux mêmes images, emblème qui dit l'effet (ex. un anneau de multiplicateur pour un mode multiplicateur) |

## 8. Règles et table des gains — TOUJOURS

Une illustration par mécanique expliquée (`rules<Name>`, 1024 × 1024,
transparent, sans texte) : connexion, cascade, Wild, jauge, chaque pouvoir,
Bonus, chaque mode payant. Les symboles réutilisent leurs poses fixes.

## 9. Audio — TOUJOURS (fiche, produite à part)

Le prompt donne la fiche ; l'audio se génère avec un outil audio. WAV 48 kHz
24 bits, boucles SANS CLIC au point de bouclage, rien de normalisé à fond.

| Indice | Spécification |
| --- | --- |
| `musicBase` | boucle 45 à 60 s |
| `musicBonus` | boucle 45 à 60 s, même tonalité, plus intense |
| `musicBonusIntense` | si un niveau de Bonus supérieur existe |
| `stingWelcome`, `stingBonusTrigger`, `stingBonusTransition`, `stingBonusEnd`, `stingReturnBase` | phrases musicales de **3 s maximum** (au-delà elles débordent sur l'étape suivante en turbo) |
| `stingAnticipation` | 3 s maximum, si quasi-déclenchement |
| `spinStart`, `reelLoop` (boucle 1 s), `reelStop` ×5 | rouleaux |
| `uiClick` ×4 variantes | |
| `symbolHit` ×4, `premiumHit` ×4, `wildLand` ×4 | variantes pour éviter la répétition |
| `cascadeClear`, `cascadeFall`, `cascadeLand` | si cascade |
| `multiplierUp` | si multiplicateurs |
| `meterCharge` ×4, `meterFull` | si jauge |
| un son par pouvoir, par personnage (×4 variantes) | selon la fiche |
| `winRollup` (boucle 1,6 s), `winEnd` | gains |
