/**
 * Pixi SANS `eval` : la page de jeu de Stake l'interdit (politique de sécurité),
 * et Pixi refusait alors de démarrer — écran noir en staging (leçon BITE BLOOM).
 * Module officiel de Pixi, importé avant toute création de l'application. Il ne
 * fonctionne bien qu'avec le moteur WebGL : `pixi-svelte` est réglé sur WebGL
 * (divergence documentée dans `docs/FRONTEND.md`).
 */
import 'pixi.js/unsafe-eval';
import { createApp } from 'pixi-svelte';

import assets from './assets';

export const { stateApp } = createApp({ assets });
