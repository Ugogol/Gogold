/**
 * Configuration de jeu — BITE BLOOM.
 *
 * ⚠️ `gameID` ci-dessous est un IDENTIFIANT DE DÉVELOPPEMENT PROVISOIRE.
 * Ce n'est PAS l'identifiant Stake officiel : celui-ci sera attribué par Stake
 * (format `{provider}_{n}_{nom}`, cf. `math/src/config/config.py`) et devra
 * remplacer cette valeur ici, puis dans `math/games/<game_id>/`.
 *
 * Il est volontairement déclaré à UN SEUL endroit du frontend pour que le
 * renommage soit trivial. Ne pas le recopier ailleurs.
 *
 * Le bloc `export default` REFLÈTE `config_fe_0_0_bite_bloom.json`, produit par
 * le Math SDK (`math/games/0_0_bite_bloom/library/configs/`, voir
 * docs/CONFIGURATION.md §5.1) : RTP, modes de mise, table de gains. Il sert
 * l'AFFICHAGE — table des gains, règles, menu — et n'engage aucun payout : le
 * montant d'un gain vient toujours du Book. À recopier après chaque nouvelle
 * génération du Math ; `providerName` et `gameName` restent ceux du frontend,
 * le fichier du Math portant encore les valeurs du sample.
 */
export const DEV_GAME_ID = 'dev_bite_bloom';

/**
 * Version du FRONTEND, affichée dans les réglages (`GameVersion`). À garder
 * alignée sur `package.json` et à monter à chaque dépôt sur Stake.
 */
export const GAME_VERSION = '1.0.0';

/**
 * Nombre de connexions du Wild menant au Bonus.
 *
 * Règle de jeu fixe, donc configuration — jamais un champ de bookEvent. Le
 * frontend ne compte pas : il reçoit la charge absolue dans `wildMove` et se
 * sert de cette valeur uniquement pour savoir quand afficher l'état d'attente.
 */
export const WILD_MAX_CHARGE = 4;

/**
 * Plafond d'un multiplicateur de case — `MAX_POSITION_MULT` de
 * `math/games/0_0_bite_bloom/game_config.py`.
 *
 * Règle fixe du jeu, donc configuration. Le frontend ne s'en sert que pour
 * situer une valeur reçue du Book sur la rampe de couleurs du badge : il ne
 * calcule ni ne plafonne aucun multiplicateur.
 */
export const MAX_CELL_MULTIPLIER = 4096;

/**
 * Grille de départ du mode x32 SPINS — `SPIN_X32_START_MULT` de
 * `math/games/0_0_bite_bloom/game_config.py`. Règle fixe du mode : elle sert à
 * MONTRER la grille ×32 tant que le mode est actif, entre deux spins. Pendant
 * un spin, c'est la grille du Book qui fait foi.
 */
export const SPIN_X32_START_MULT = 32;

/**
 * Règles FIXES du jeu, reprises de `math/games/0_0_bite_bloom/game_config.py`.
 * Elles ne servent qu'à rédiger les règles affichées au joueur (`GameRules`) :
 * aucune n'est appliquée par le frontend.
 */
export const GAME_RULES = {
	/** `MIN_CLUSTER_SIZE` */
	minClusterSize: 4,
	/** `freespin_triggers` : 4 connexions du Wild → 10 Free Spins, +5 en Bonus. */
	freeSpins: 10,
	retriggerSpins: 5,
	/** `WILD_SPLIT_EXTRA_WILDS` */
	splitWilds: 3,
	/** `SNAKE_PATH_LENGTH` */
	snakeLength: [3, 5],
} as const;

const config = {
	providerName: 'gogold',
	gameName: 'bite_bloom',
	gameID: DEV_GAME_ID,
	rtp: 0.96,
	numReels: 5,
	numRows: [5, 5, 5, 5, 5],
	betModes: {
		base: {
			cost: 1.0,
			feature: true,
			buyBonus: false,
			rtp: 0.96,
			max_win: 10000.0,
		},
		bonus: {
			cost: 100.0,
			feature: true,
			buyBonus: true,
			rtp: 0.96,
			max_win: 10000.0,
		},
		super_bonus: {
			cost: 150.0,
			feature: true,
			buyBonus: true,
			rtp: 0.96,
			max_win: 10000.0,
		},
		wild_spins: {
			cost: 3.0,
			feature: true,
			buyBonus: false,
			rtp: 0.96,
			max_win: 10000.0,
		},
		spin_x32: {
			cost: 20.0,
			feature: true,
			buyBonus: false,
			rtp: 0.96,
			max_win: 10000.0,
		},
	},
	symbols: {
		H1: {
			paytable: [
				{ '4': 0.2 },
				{ '5': 0.3 },
				{ '6': 0.3 },
				{ '7': 0.4 },
				{ '8': 0.4 },
				{ '9': 0.5 },
				{ '10': 0.6 },
				{ '11': 0.6 },
				{ '12': 0.9 },
				{ '13': 0.9 },
				{ '14': 0.9 },
				{ '15': 1.2 },
				{ '16': 1.2 },
				{ '17': 1.2 },
				{ '18': 1.2 },
				{ '19': 1.2 },
				{ '20': 1.8 },
				{ '21': 1.8 },
				{ '22': 1.8 },
				{ '23': 1.8 },
				{ '24': 1.8 },
				{ '25': 1.8 },
			],
		},
		H2: {
			paytable: [
				{ '4': 0.3 },
				{ '5': 0.3 },
				{ '6': 0.4 },
				{ '7': 0.5 },
				{ '8': 0.5 },
				{ '9': 0.6 },
				{ '10': 0.8 },
				{ '11': 0.8 },
				{ '12': 1.1 },
				{ '13': 1.1 },
				{ '14': 1.1 },
				{ '15': 1.5 },
				{ '16': 1.5 },
				{ '17': 1.5 },
				{ '18': 1.5 },
				{ '19': 1.5 },
				{ '20': 2.3 },
				{ '21': 2.3 },
				{ '22': 2.3 },
				{ '23': 2.3 },
				{ '24': 2.3 },
				{ '25': 2.3 },
			],
		},
		H3: {
			paytable: [
				{ '4': 0.3 },
				{ '5': 0.4 },
				{ '6': 0.5 },
				{ '7': 0.5 },
				{ '8': 0.6 },
				{ '9': 0.8 },
				{ '10': 1.0 },
				{ '11': 1.0 },
				{ '12': 1.3 },
				{ '13': 1.3 },
				{ '14': 1.3 },
				{ '15': 1.8 },
				{ '16': 1.8 },
				{ '17': 1.8 },
				{ '18': 1.8 },
				{ '19': 1.8 },
				{ '20': 2.8 },
				{ '21': 2.8 },
				{ '22': 2.8 },
				{ '23': 2.8 },
				{ '24': 2.8 },
				{ '25': 2.8 },
			],
		},
		H4: {
			paytable: [
				{ '4': 0.4 },
				{ '5': 0.5 },
				{ '6': 0.5 },
				{ '7': 0.6 },
				{ '8': 0.8 },
				{ '9': 0.9 },
				{ '10': 1.2 },
				{ '11': 1.2 },
				{ '12': 1.6 },
				{ '13': 1.6 },
				{ '14': 1.6 },
				{ '15': 2.2 },
				{ '16': 2.2 },
				{ '17': 2.2 },
				{ '18': 2.2 },
				{ '19': 2.2 },
				{ '20': 3.3 },
				{ '21': 3.3 },
				{ '22': 3.3 },
				{ '23': 3.3 },
				{ '24': 3.3 },
				{ '25': 3.3 },
			],
		},
		L1: {
			paytable: [
				{ '4': 0.1 },
				{ '5': 0.1 },
				{ '6': 0.1 },
				{ '7': 0.1 },
				{ '8': 0.1 },
				{ '9': 0.2 },
				{ '10': 0.4 },
				{ '11': 0.4 },
				{ '12': 0.5 },
				{ '13': 0.5 },
				{ '14': 0.5 },
				{ '15': 0.6 },
				{ '16': 0.6 },
				{ '17': 0.6 },
				{ '18': 0.6 },
				{ '19': 0.6 },
				{ '20': 1.0 },
				{ '21': 1.0 },
				{ '22': 1.0 },
				{ '23': 1.0 },
				{ '24': 1.0 },
				{ '25': 1.0 },
			],
		},
		L2: {
			paytable: [
				{ '4': 0.1 },
				{ '5': 0.1 },
				{ '6': 0.1 },
				{ '7': 0.1 },
				{ '8': 0.1 },
				{ '9': 0.2 },
				{ '10': 0.4 },
				{ '11': 0.4 },
				{ '12': 0.5 },
				{ '13': 0.5 },
				{ '14': 0.5 },
				{ '15': 0.6 },
				{ '16': 0.6 },
				{ '17': 0.6 },
				{ '18': 0.6 },
				{ '19': 0.6 },
				{ '20': 1.0 },
				{ '21': 1.0 },
				{ '22': 1.0 },
				{ '23': 1.0 },
				{ '24': 1.0 },
				{ '25': 1.0 },
			],
		},
		L3: {
			paytable: [
				{ '4': 0.1 },
				{ '5': 0.1 },
				{ '6': 0.1 },
				{ '7': 0.1 },
				{ '8': 0.1 },
				{ '9': 0.2 },
				{ '10': 0.4 },
				{ '11': 0.4 },
				{ '12': 0.5 },
				{ '13': 0.5 },
				{ '14': 0.5 },
				{ '15': 0.6 },
				{ '16': 0.6 },
				{ '17': 0.6 },
				{ '18': 0.6 },
				{ '19': 0.6 },
				{ '20': 1.0 },
				{ '21': 1.0 },
				{ '22': 1.0 },
				{ '23': 1.0 },
				{ '24': 1.0 },
				{ '25': 1.0 },
			],
		},
		L4: {
			paytable: [
				{ '4': 0.1 },
				{ '5': 0.1 },
				{ '6': 0.1 },
				{ '7': 0.1 },
				{ '8': 0.1 },
				{ '9': 0.2 },
				{ '10': 0.4 },
				{ '11': 0.4 },
				{ '12': 0.5 },
				{ '13': 0.5 },
				{ '14': 0.5 },
				{ '15': 0.6 },
				{ '16': 0.6 },
				{ '17': 0.6 },
				{ '18': 0.6 },
				{ '19': 0.6 },
				{ '20': 1.0 },
				{ '21': 1.0 },
				{ '22': 1.0 },
				{ '23': 1.0 },
				{ '24': 1.0 },
				{ '25': 1.0 },
			],
		},
		W: { paytable: null, special_properties: ['wild'] },
		/**
		 * SUPER WILD. Même rôle mécanique que `W` — il substitue et se charge de la
		 * même façon — mais bien plus rare, et ses 4 connexions mènent au SUPER
		 * Bonus. Le frontend ne décide rien de tout cela : il reçoit le symbole dans
		 * le plateau et le drapeau `super` dans l'event de déclenchement.
		 */
		SW: { paytable: null, special_properties: ['wild'] },
	},
	paddingReels: {
		basegame: '',
		freegame: '',
	},
};

export default config;

/**
 * Gain maximal, en multiple de la mise — le `wincap` du Math, repris de
 * `config_fe` (`betModes.base.max_win`). Mis en avant à l'écran de chargement
 * et dans le texte défilant ; jamais saisi à la main.
 */
export const MAX_WIN_MULTIPLIER = config.betModes.base.max_win;

/** « 10,000× » : séparateur de milliers anglais, comme les montants Stake. */
export const formatMaxWin = () => `${MAX_WIN_MULTIPLIER.toLocaleString('en-US')}×`;
