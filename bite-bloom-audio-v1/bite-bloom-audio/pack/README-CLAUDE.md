# Bite Bloom — pack audio v1

Pack sonore original pour les événements actuellement définis dans le jeu : 74 familles, 129 fichiers distincts (122 effets/jingles et 7 boucles). Composition et synthèse procédurales originales, sans banque de samples externe ni enregistrement vocal. Les créatures produisent des vocalisations synthétiques non verbales.

## Direction sonore

Jardin minéral pastel, organique et un peu malicieux. Percussions de graines arrondies, notes pincées et marimba boisé, froissement de pétales, bulles de sève et petites créatures somnolentes. Mode de couleur ré dorien/ré mineur. Musique base à 92 BPM, bonus à 110 BPM. Les jingles partagent la même palette harmonique.

Les gains sont différenciés par leur motif, leur durée et leur densité. Les paliers de charge utilisent quatre notes ascendantes. Les collisions restent courtes pour que les cascades aient de l’espace. Les variantes servent uniquement à varier les sons ; elles n’affectent aucune mécanique ni aucun résultat de jeu.

## Fichiers prêts à intégrer

| Emplacement | Fonction |
|---|---|
| `runtime/sfx/*.ogg`, `*.mp3` | Effets/jingles individuels, compressés et exportés |
| `runtime/loops/*.ogg`, `*.mp3` | 3 musiques, 2 ambiances, spin et décompte de gain |
| `runtime/sprite/sounds.json` | Sprite audio au format `sprite`, `src`, `config` de l’exemple officiel Stake |
| `runtime/sprite/sounds.ogg`, `sounds.mp3` | Banque réunie : une route de chargement simple pour `utils-sound` |
| `masters/*.wav` | Masters PCM 16 bits, 48 kHz ; aucun nouvel export nécessaire pour le jeu |
| `metadata/audio-manifest.json` | Cue, variantes, bus, gain conseillé, durées et chemins |
| `metadata/events.json` | Déclencheurs de présentation et repères temporels |
| `metadata/audio-catalog.csv` | Catalogue lisible de tous les sons |
| `metadata/audio-validation.json` | Contrôles des fichiers, niveaux, codec et boucles |
| `integration/audio-director.js` | Adaptateur vers l’instance `utils-sound` existante |
| `integration/StakeAudio.example.svelte` | Exemple de branchement dans le template, à adapter/typechecker dans le jeu |
| `listen/index.html` | Page d’écoute autonome, utilisable après décompression sans installation |

Lancer la page d’écoute par double-clic. Elle utilise les fichiers MP3 locaux et ne contacte aucun service externe. Écouter aussi `listen/apercu.mp3`, une mise en scène de 36 secondes ; son mix est indicatif.

## Intégration recommandée dans le template Stake

1. Copier `runtime` sous `static/assets/bite-bloom-audio/runtime` dans le template SvelteKit Stake (ou `public/assets/bite-bloom-audio/runtime` si le projet utilise ce dossier). L’URL publique obtenue doit être `/assets/bite-bloom-audio/runtime`. Les masters WAV et la page d’écoute n’ont pas besoin d’être servis avec le jeu.
2. Ajouter l’entrée `sounds` du fichier `integration/stake-assets.json` au manifest du jeu. Le JSON de sprite contient déjà les URL relatives correspondantes. Si le dossier change, modifier les deux `src` du JSON et le chemin du manifest, pas les régions temporelles.
3. Charger la banque avec l’instance `createSound` du jeu et garder les contrôles de volume/mute/visibilité du SDK. Ne pas créer une deuxième application ou remplacer sa machine à états.
4. Copier `integration` et `metadata/audio-manifest.json` dans le code source en conservant leurs chemins relatifs, puis brancher `createAudioDirector(sound, manifest)`. `play(cue)` choisit une variante différente de la dernière, applique un cooldown et limite le nombre de voix du bus. `land(visualId)` choisit la matière du symbole. L’exemple Svelte sert de branchement à adapter dans le composant audio existant.
5. Après une interaction utilisateur qui autorise l’audio, appeler `setMode('base')`, puis `setMode('bonus')` aux transitions. Les sons ne doivent pas être lancés automatiquement avant ce déverrouillage.
6. Utiliser les événements natifs d’animation pour la synchronisation. `onSpine('attack_peak')` joue la morsure ; `return_to_idle` joue le relâchement. Les recettes planifiées sont une alternative de démonstration : ne pas cumuler recette et événements natifs.
7. Lors d’un skip/cancel, `stopPresentation()` annule les sons retardés et les boucles d’action. La musique et l’ambiance restent en place. `destroy()` nettoie tout ce que l’adaptateur a lancé.
8. Fournir le niveau de gain (`win_small`, `win_medium`, `win_big`, `win_epic`, `win_max`) depuis les règles du jeu. **Le pack ne calcule aucun montant ni aucun seuil.** Ne pas déclencher les cinq jingles en même temps.

Le sprite complet se décode en environ 89 MiB de PCM float stéréo. C’est la route simple ; les fichiers individuels permettent un chargement différé sur mobile. Choisir une route sans charger les deux banques en double. OGG est le format préféré, MP3 sert de secours. Les masters et OGG ont des durées contrôlées ; vérifier aussi les boucles MP3 sur les navigateurs cibles, car leur gestion du padding dépend du décodeur.

## Règles de mix

- Ne pas jouer un son par case simultanément sur les 25 cases. Grouper effacement et cluster par vague ; les atterrissages ont un plafond de trois voix.
- Les gains et pouvoirs importants passent devant les collisions. Les sons de personnage idle ont un cooldown de 11 secondes et restent optionnels ; ne pas les rejouer à chaque boucle Spine.
- Les bus personnage et pouvoir acceptent trois couches pour laisser une inspiration, un déplacement et un impact se chevaucher. Le bus gain reste exclusif.
- La musique garde son tempo en turbo. Réduire les délais des événements et le nombre de collisions ; accélérer toutes les musiques déformerait la DA.
- Arrêter `spin_loop` à l’arrivée de la grille ; arrêter `win_count_loop` à la fin du compteur ou lors du skip.
- Les gains et priorités fournis sont des valeurs de départ. Vérifier le mix dans le vrai jeu avec ses autres sons, sur casque et haut-parleur de téléphone.

## Portée de la validation

Les contrôles portent sur les fichiers décodables, le nombre de samples, la saturation, le DC, les débuts/fins des effets, les jonctions des boucles, les limites du sprite et l’adaptateur testé avec l’API de playback injectée. Les boucles sont construites par sommation circulaire, avec leur queue de réverbération repliée dans le début.

La direction artistique et le mix final doivent être jugés à l’écoute dans le jeu. Aucun contrôle d’écoute humaine ou de lecture navigateur n’est revendiqué. Le site d’origine n’a pas été modifié et les sons n’ont pas encore été intégrés au projet Stake absent.

## Références techniques

- [Stake — utils-sound](https://stakeengine-web-sdk.mintlify.app/packages/utils-sound)
- [Exemple audio officiel — template cluster](https://github.com/StakeEngine/web-sdk/blob/main/apps/cluster/static/assets/audio/sounds.json)
- [API officielle createSound](https://github.com/StakeEngine/web-sdk/blob/main/packages/utils-sound/src/createSound.svelte.ts)

Voir `metadata/events.json` pour la correspondance détaillée avec les animations de Bite Bloom.
