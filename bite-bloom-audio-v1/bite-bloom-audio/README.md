# Bite Bloom — audio v1

Le dossier `pack` contient les sons déjà exportés et prêts à intégrer. Aucun outil de création ou nouvel export n’est nécessaire.

- Ouvrir **`pack/listen/index.html`** pour parcourir les 74 familles et leurs 129 clips, écouter les variantes et tester une musique sous les effets.
- Écouter **`pack/listen/apercu.mp3`** pour une mise en scène de 36 secondes.
- Transmettre **`pack/README-CLAUDE.md`** et le dossier `pack` à Claude pour l’intégration.
- Les trois musiques, deux ambiances et deux boucles d’action sont séparées. Les déclencheurs et correspondances des 17 symboles figurent dans `pack/metadata/events.json`.

La création est originale, composée et synthétisée pour un jardin pastel organique : graines, pétales, sève, bois et vocalisations non verbales. Les contrôles techniques sont réussis. Le mix final reste à écouter dans la slot et la lecture des codecs à vérifier sur les appareils cibles.

## Sources facultatives

`tools` contient le code de synthèse, de composition, de préparation et de validation. Il sert uniquement à modifier ou régénérer la création, pas à intégrer les exports fournis. Il requiert Python, NumPy, SciPy et FFmpeg ; le test de l’adaptateur requiert Node. Depuis ce dossier, l’ordre est :

```sh
python tools/synthesize.py
python tools/prepare-pack.py
python tools/validate-audio.py
node tools/check-director.mjs
```

La génération écrit également l’aperçu dans un dossier `deliverables` à côté de ce dossier. Les tests d’adaptateur utilisent une API de lecture injectée ; ils ne remplacent pas l’intégration dans le vrai projet Svelte/Stake.
