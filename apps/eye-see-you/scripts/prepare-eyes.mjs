#!/usr/bin/env node
// @ts-nocheck — outil de production (Node), hors runtime : pas vérifié par svelte-check.
/**
 * EYE SEE YOU — installe le rig des yeux P1–P3 de la DA v2 dans la scène runtime.
 *
 * En LECTURE SEULE sur les livraisons : `source-assets/eye-see-you/delivery-v2/
 * 01 - Scène et yeux/` (références P1, P2, rig complet P1–P3 et outils de
 * fusion livrés) et le rig local archivé
 * (`source-assets/eye-see-you/animations/EYE_SEE_YOU_Impact_V2_Runtime/assets/scene/`,
 * identique à l'octet au `yeux.json` runtime d'avant ce script). Produit, dans
 * `static/assets/spines/scene/` :
 *
 *   yeux.json             rig local + clips P1 (`blink`, `widen`, `dilate`,
 *                         `stareCamera`, `eclipse`, `lookColumn3..5`), slots et
 *                         clips P2 (crans de l'iris, `ascend`, paupières et halo
 *                         Éclipse), clips P3 (`stareOpen/Hold/CloseSlow/CloseSnap`),
 *                         plus le slot de contrôle `fond_bonus` (voir plus bas)
 *   scene.atlas           atlas local (pages re-détourées, `scene/README.md`)
 *                         + les deux pages P2, à la suite
 *   irisNotches.webp      crans et éclat de l'iris (page livrée, nom livré)
 *   eclipseEyes.webp      paupières et halo Éclipse (idem)
 *
 * Procédure de la livraison (`controller/Lisez-moi_P1..P3.md`) : la P1 n'a pas
 * d'outil de fusion — son noyau est vérifié identique au rig local (os, slots,
 * attachements, clips communs), puis ses clips sont ajoutés ; ensuite
 * `mergeEyeRig` / `mergeEyeAtlas` (`mergePhaseTwoEyes.mjs`) et
 * `mergeStareClips` (`mergePhaseThreeEyes.mjs`), importés tels quels depuis la
 * livraison. Le résultat est comparé au rig complet livré.
 *
 * `fond_bonus` : slot de contrôle SANS attachement (comme `fond_violet` …
 * `fond_eclipse`), posé juste avant `fond_eclipse` comme le prévoit la notice P2
 * (« les noms de slots Graphite peuvent rester en place juste avant
 * *_eclipse »). Son alpha est le poids de la palette Graphite du bonus
 * (`palettes-bonus.json`) que lit `createPhaseTwoPaletteReader` ; le jeu le
 * règle (`SceneDirector.svelte`). Aucune image n'est ajoutée.
 *
 * Pages : passées par `tooling/assets/prepare-spine.py` à l'échelle 1 (WebP,
 * nom livré, atlas réécrit, JSON compacté). Densité : les deux pages sont
 * peintes au double du repère de la scène (paupière Éclipse 792 px pour un
 * attachement de 396 unités), comme les pages `yeux-follets-0N` déjà en place :
 * même densité que les yeux qu'elles recouvrent, donc pas de réduction.
 *
 *     node apps/eye-see-you/scripts/prepare-eyes.mjs
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(APP, '..', '..');
const DELIVERY = path.join(ROOT, 'source-assets', 'eye-see-you', 'delivery-v2', '01 - Scène et yeux');
const LOCAL = path.join(ROOT, 'source-assets', 'eye-see-you', 'animations', 'EYE_SEE_YOU_Impact_V2_Runtime', 'assets', 'scene');
const OUT = path.join(APP, 'static', 'assets', 'spines', 'scene');
const PREPARE = path.join(ROOT, 'tooling', 'assets', 'prepare-spine.py');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const readText = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const blocks = (text) => text.trim().split(/\n\s*\n/);
const pageName = (block) => block.split('\n')[0].trim();

const { mergeEyeRig, mergeEyeAtlas } = await import(pathToFileURL(path.join(DELIVERY, 'controller', 'mergePhaseTwoEyes.mjs')).href);
const { mergeStareClips } = await import(pathToFileURL(path.join(DELIVERY, 'controller', 'mergePhaseThreeEyes.mjs')).href);

const local = readJson(path.join(LOCAL, 'yeux.json'));
const p1 = readJson(path.join(DELIVERY, 'ReferencesFusion_P1', 'yeux.json'));
const p2 = readJson(path.join(DELIVERY, 'ReferencesFusion_P2', 'yeux.json'));
const complete = readJson(path.join(DELIVERY, 'Yeux_Spine42_Complet_P1-P3', 'yeux.json'));

// --- P1 : noyau identique, clips ajoutés ------------------------------------
for (const key of ['skeleton', 'bones', 'slots', 'skins']) assert.ok(same(local[key], p1[key]), `P1 : ${key} diffère du rig local`);
for (const [name, clip] of Object.entries(local.animations)) assert.ok(same(clip, p1.animations[name]), `P1 : clip ${name} modifié`);
const withP1 = structuredClone(local);
for (const [name, clip] of Object.entries(p1.animations)) withP1.animations[name] ??= structuredClone(clip);

// --- P2 puis P3 : outils de la livraison -----------------------------------
const rig = mergeStareClips(mergeEyeRig(withP1, p1, p2), complete);
for (const key of ['bones', 'slots', 'skins', 'animations']) {
	console.log(`rig fusionné / rig complet livré — ${key} : ${same(rig[key], complete[key]) ? 'identiques' : 'DIFFÉRENTS'}`);
}

// --- Slot de contrôle de la palette Graphite du bonus ----------------------
assert.ok(!rig.slots.some((slot) => slot.name === 'fond_bonus'), 'fond_bonus existe déjà');
const eclipseAt = rig.slots.findIndex((slot) => slot.name === 'fond_eclipse');
assert.ok(eclipseAt > 0, 'fond_eclipse absent');
rig.slots.splice(eclipseAt, 0, { name: 'fond_bonus', bone: 'root', color: 'ffffff00' });

// --- Atlas : pages locales + pages P2 --------------------------------------
const localAtlas = readText(path.join(LOCAL, 'scene.atlas'));
const merged = mergeEyeAtlas(localAtlas, readText(path.join(DELIVERY, 'ReferencesFusion_P1', 'scene.atlas')), readText(path.join(DELIVERY, 'ReferencesFusion_P2', 'scene.atlas')));
console.log('pages ajoutées :', merged.added.join(', '));
const addedBlocks = blocks(merged.text).filter((block) => merged.added.includes(pageName(block)));

// --- Passage runtime (prepare-spine.py, échelle 1) -------------------------
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'esy-eyes-'));
try {
	const src = path.join(stage, 'yeux');
	const dst = path.join(stage, 'out');
	fs.mkdirSync(src);
	fs.writeFileSync(path.join(src, 'yeux.json'), JSON.stringify(rig));
	fs.writeFileSync(path.join(src, 'yeux.atlas'), addedBlocks.join('\n\n') + '\n');
	for (const page of merged.added) {
		fs.copyFileSync(path.join(DELIVERY, 'Yeux_Spine42_Complet_P1-P3', page), path.join(src, page));
	}
	execFileSync('python', [PREPARE, '--src', src, '--out', dst, '--scale', '1'], { stdio: 'inherit' });

	fs.copyFileSync(path.join(dst, 'yeux.json'), path.join(OUT, 'yeux.json'));
	const runtimePages = blocks(readText(path.join(dst, 'yeux.atlas')));
	for (const block of runtimePages) fs.copyFileSync(path.join(dst, pageName(block)), path.join(OUT, pageName(block)));
	fs.writeFileSync(path.join(OUT, 'scene.atlas'), [...blocks(localAtlas), ...runtimePages].join('\n\n') + '\n');
	console.log('écrit :', ['yeux.json', 'scene.atlas', ...runtimePages.map(pageName)].join(', '));
} finally {
	fs.rmSync(stage, { recursive: true, force: true });
}
