import { createSound } from 'utils-sound';

/**
 * Sons du jeu — sons du SITE de présentation Bite Bloom, chargés comme SPRITE.
 *
 * Les 78 cues vivent dans une seule banque (`static/assets/audio/sounds.json`,
 * avec ses deux sources OGG et MP3), construite à partir des WAV du site par
 * `tooling/assets/build-audio-sprite.py` depuis `audio-sprite.json`. Ce module
 * en est le catalogue typé : un nom absent d'ici n'existe pas dans la banque.
 *
 * ── TROIS LECTEURS, TROIS RÔLES ─────────────────────────────────────────────
 * `createSound` du SDK expose `players.music`, `players.loop` et `players.once`,
 * et gère déjà le volume, le mute et la mise en veille de l'onglet. Rien n'est
 * réimplémenté ici : ce module ne fait que NOMMER les sons.
 *
 *   music   les musiques de fond, exclusives entre elles
 *   loop    ambiance et boucle de rouleaux, qui se superposent à la musique
 *   once    tout le reste, y compris les « stings » musicaux (gains, entrée en
 *           Bonus…) : ce sont des phrases courtes qui passent DEVANT le fond,
 *           atténué pendant ce temps par `AUDIO_MIX`
 *
 * ── LES VARIANTES ───────────────────────────────────────────────────────────
 * Le site livre la plupart des effets en quatre prises — `wild_hop_01` à `_04`.
 * Elles ne servent QU'À éviter la répétition : aucune ne porte de sens de jeu, et
 * en choisir une au hasard n'influe sur aucun résultat. Voir `pickVariant`.
 */

export type MusicName =
	| 'music_base'
	| 'music_bonus'
	| 'music_bonus_intense';

export type LoopName = 'win_rollup';

export type SoundEffectName =
	| 'sting_welcome'
	| 'sting_anticipation'
	| 'sting_bonus_trigger'
	| 'sting_bonus_transition'
	| 'sting_extra_spins'
	| 'sting_super_wild'
	| 'bud_bloom_1'
	| 'bud_bloom_2'
	| 'bud_bloom_3'
	| 'bud_bloom_4'
	| 'sting_bonus_end'
	| 'sting_return_base'
	| 'ui_click_01'
	| 'ui_click_02'
	| 'ui_click_03'
	| 'ui_click_04'
	/** Départ des rouleaux : `sfx_btn_spin` du sample Stake `apps/lines`, joué une fois. */
	| 'reel_spin'
	| 'reel_stop_1'
	| 'reel_stop_2'
	| 'reel_stop_3'
	| 'reel_stop_4'
	| 'reel_stop_5'
	| 'symbol_hit_01'
	| 'symbol_hit_02'
	| 'symbol_hit_03'
	| 'symbol_hit_04'
	| 'premium_hit_01'
	| 'premium_hit_02'
	| 'premium_hit_03'
	| 'premium_hit_04'
	| 'cascade_clear'
	| 'cascade_fall'
	| 'cascade_land'
	| 'wild_land_01'
	| 'wild_land_02'
	| 'wild_land_03'
	| 'wild_land_04'
	| 'wild_hop_01'
	| 'wild_hop_02'
	| 'wild_hop_03'
	| 'wild_hop_04'
	| 'bud_charge_01'
	| 'bud_charge_02'
	| 'bud_charge_03'
	| 'bud_charge_04'
	| 'bud_open_01'
	| 'bud_open_02'
	| 'bud_open_03'
	| 'bud_open_04'
	| 'vorax_wake_01'
	| 'vorax_wake_02'
	| 'vorax_wake_03'
	| 'vorax_wake_04'
	| 'vorax_bite_01'
	| 'vorax_bite_02'
	| 'vorax_bite_03'
	| 'vorax_bite_04'
	| 'root_grow_01'
	| 'root_grow_02'
	| 'root_grow_03'
	| 'root_grow_04'
	| 'multiplier_up'
	| 'win_end'
	| 'bonus_open'
	| 'bonus_close';

export type SoundName = MusicName | LoopName | SoundEffectName;

/**
 * LE FOND SONORE — musiques et ambiances, par opposition à tout ce qui se joue
 * devant.
 *
 * Ces deux listes servent à deux choses, et à rien d'autre : rendre les
 * ambiances EXCLUSIVES entre elles, et savoir quoi atténuer quand un gros gain
 * passe au premier plan (voir `AUDIO_MIX`).
 *
 * `players.music` du SDK met déjà en pause la musique précédente quand une
 * nouvelle démarre ; `players.loop`, lui, superpose — c'est son rôle, une
 * cascade et un décompte doivent pouvoir se recouvrir. Les ambiances sont le
 * cas particulier : ce sont des boucles par leur nature technique, mais un fond
 * de mode par leur rôle, et deux fonds de mode ne vont jamais ensemble.
 */
/**
 * Aucune ambiance aujourd'hui : le souffle du jardin a été retiré à la demande
 * (« ça prend trop de place »). Le mécanisme reste prêt pour une ambiance future.
 */
export const AMBIENCE_NAMES = [] as const;
export type AmbienceName = (typeof AMBIENCE_NAMES)[number];

export const MUSIC_NAMES = ['music_base', 'music_bonus', 'music_bonus_intense'] as const;

/**
 * LES PHRASES — stings musicaux joués une fois (1,4 à 7,8 s). Chacun accompagne
 * UNE étape et passe devant le fond ; aucun ne doit déborder sur la suivante.
 * En turbo, ou quand le joueur clique pour passer, `sting_bonus_end` (7,8 s)
 * jouait encore sous `music_base` et `sting_return_base`, et
 * `sting_bonus_transition` sous les premiers Free Spins : deux musiques à la
 * fois. Les handlers les coupent à chaque changement d'étape (`soundCutPhrases`).
 */
export const PHRASE_NAMES = [
	'sting_welcome',
	'sting_anticipation',
	'sting_bonus_trigger',
	'sting_bonus_transition',
	'sting_extra_spins',
	'sting_super_wild',
	'sting_bonus_end',
	'sting_return_base',
] as const satisfies readonly SoundEffectName[];

const sound = createSound<SoundName>();

export { sound };

/**
 * Familles de cues existant en plusieurs prises. Elles ne servent QU'À éviter la
 * répétition mécanique : aucune variante ne porte de sens de jeu.
 */
export const SOUND_VARIANTS = {
	bud_charge: ['bud_charge_01', 'bud_charge_02', 'bud_charge_03', 'bud_charge_04'],
	bud_open: ['bud_open_01', 'bud_open_02', 'bud_open_03', 'bud_open_04'],
	premium_hit: ['premium_hit_01', 'premium_hit_02', 'premium_hit_03', 'premium_hit_04'],
	root_grow: ['root_grow_01', 'root_grow_02', 'root_grow_03', 'root_grow_04'],
	symbol_hit: ['symbol_hit_01', 'symbol_hit_02', 'symbol_hit_03', 'symbol_hit_04'],
	ui_click: ['ui_click_01', 'ui_click_02', 'ui_click_03', 'ui_click_04'],
	vorax_bite: ['vorax_bite_01', 'vorax_bite_02', 'vorax_bite_03', 'vorax_bite_04'],
	vorax_wake: ['vorax_wake_01', 'vorax_wake_02', 'vorax_wake_03', 'vorax_wake_04'],
	wild_hop: ['wild_hop_01', 'wild_hop_02', 'wild_hop_03', 'wild_hop_04'],
	wild_land: ['wild_land_01', 'wild_land_02', 'wild_land_03', 'wild_land_04'],
} as const;

export type SoundFamily = keyof typeof SOUND_VARIANTS;

/**
 * Choisit une prise, en évitant celle qui vient d'être jouée.
 *
 * Un simple tirage aléatoire répète la même prise une fois sur trois quand une
 * famille en compte trois — assez pour que l'oreille l'entende, surtout sur une
 * cascade où le son revient coup sur coup. On exclut donc la dernière.
 *
 * Le tirage est purement décoratif : il ne touche ni au résultat, ni au montant,
 * ni à la séquence.
 */
const lastPlayed = new Map<SoundFamily, SoundName>();

export const pickVariant = (family: SoundFamily): SoundName => {
	const takes = SOUND_VARIANTS[family] as readonly SoundName[];
	const previous = lastPlayed.get(family);
	const pool = takes.length > 1 ? takes.filter((take) => take !== previous) : takes;
	const chosen = pool[Math.floor(Math.random() * pool.length)];
	lastPlayed.set(family, chosen);
	return chosen;
};

