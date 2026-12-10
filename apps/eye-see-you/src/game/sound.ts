import { createSound } from 'utils-sound';

import type { PowerName } from './typesBookEvent';

/**
 * Sons du jeu, chargés en SPRITE par le SDK (`utils-sound`, Howler) depuis
 * `static/assets/audio/sounds.json` : banque construite par
 * `tooling/assets/build-audio-sprite.py` depuis `audio-sprite.json`, à partir
 * des WAV préparés par `scripts/process-audio.py` (sons ElevenLabs). Ce module
 * en est le catalogue typé : un nom absent d'ici n'existe pas dans la banque.
 *
 * Trois lecteurs du SDK, trois rôles (comme BITE BLOOM) :
 *   music   fonds musicaux, exclusifs entre eux (`Sound.svelte` enchaîne)
 *   loop    nappes et boucles qui se superposent (bait, compteur)
 *   once    tout le reste
 *
 * Musique : ré mineur, 96 BPM ; chaque boucle est un nombre entier de mesures.
 */

export type MusicName = 'music_base' | 'music_bonus_eveil';

export type LoopName = 'bait_drone' | 'bait_heartbeat' | 'rollup_tick';

export type SoundEffectName =
	| 'wisp_ignite_1'
	| 'wisp_ignite_2'
	| 'wisp_ignite_3'
	| 'wisp_ignite_4'
	| 'wisp_hold'
	| 'wisp_depart'
	| 'impact_braise'
	| 'impact_scission'
	| 'impact_contrechamp'
	| 'aura_on'
	| 'bait_enter'
	| 'bait_eyes'
	| 'bait_riser_1'
	| 'bait_riser_2'
	| 'bait_riser_3'
	| 'bait_win'
	| 'bait_miss'
	| 'win_hit_small'
	| 'win_hit_mid'
	| 'win_hit_big'
	| 'way_ray'
	| 'rollup_end'
	| 'tier_up_1'
	| 'tier_up_2'
	| 'tier_up_3'
	| 'tier_up_4';

export type SoundName = MusicName | LoopName | SoundEffectName;

export const MUSIC_NAMES = ['music_base', 'music_bonus_eveil'] as const satisfies readonly MusicName[];

/**
 * Allumage du n-ième follet d'une activation (0, 1, 2…) : la note monte, puis
 * plafonne. Une seule prise transposée (`process-audio.py`, `IGNITE_STEPS`).
 */
export const IGNITE_SOUNDS = [
	'wisp_ignite_1',
	'wisp_ignite_2',
	'wisp_ignite_3',
	'wisp_ignite_4',
] as const satisfies readonly SoundEffectName[];

export const igniteSound = (step: number): SoundEffectName =>
	IGNITE_SOUNDS[Math.min(Math.max(step, 0), IGNITE_SOUNDS.length - 1)];

/** Un follet touche sa case : le son de son pouvoir. */
export const IMPACT_SOUND = {
	braise: 'impact_braise',
	scission: 'impact_scission',
	contrechamp: 'impact_contrechamp',
} as const satisfies Record<PowerName, SoundEffectName>;

/** Riser du bait par niveau d'anticipation du book (1 à 3). */
export const BAIT_RISERS = ['bait_riser_1', 'bait_riser_2', 'bait_riser_3'] as const satisfies readonly SoundEffectName[];
/** Durée des risers livrés (s) : ils sont calés pour FINIR à l'arrêt de la colonne. */
export const BAIT_RISER_SECONDS = 1.48;

/**
 * Coup d'un gain fêté, selon le niveau du book (`winLevel`) : 2 et moins
 * petit, 3–4 moyen, 5 et plus fort. Jamais joué sous la mise (`isCelebrated`).
 */
export const winHitSound = (winLevel: number | undefined): SoundEffectName =>
	(winLevel ?? 3) >= 5 ? 'win_hit_big' : (winLevel ?? 3) >= 3 ? 'win_hit_mid' : 'win_hit_small';

/** Palier du calque de gros gain : BIG (6) → 1 … EPIC et MAX → 4. */
export const tierUpSound = (winLevel: number): SoundEffectName =>
	(['tier_up_1', 'tier_up_2', 'tier_up_3', 'tier_up_4'] as const)[Math.min(Math.max(winLevel - 6, 0), 3)];

const sound = createSound<SoundName>();

export { sound };
