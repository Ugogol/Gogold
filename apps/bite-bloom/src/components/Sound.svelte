<script lang="ts" module>
	import type { AudioMixLevel } from '../game/constants';
	import type {
		MusicName,
		LoopName,
		AmbienceName,
		SoundName,
		SoundFamily,
	} from '../game/sound';

	export type EmitterEventSound =
		| { type: 'soundMusic'; name: MusicName }
		/** Fond de mode, EXCLUSIF — voir `AMBIENCE_NAMES`. */
		| { type: 'soundAmbience'; name: AmbienceName }
		| { type: 'soundLoop'; name: LoopName }
		| { type: 'soundOnce'; name: SoundName; forcePlay?: boolean }
		/** Joue une prise au hasard dans une famille — voir `pickVariant`. */
		| { type: 'soundVariant'; family: SoundFamily }
		| { type: 'soundStop'; name: SoundName }
		/** Vitesse de lecture d'un son en cours (1 = nominale) — `sound.rate` du SDK. */
		| { type: 'soundRate'; name: SoundName; rate: number }
		/** Changement d'étape : les phrases en cours s'effacent — voir `PHRASE_NAMES`. */
		| { type: 'soundCutPhrases' }
		/** Niveau du fond sonore — voir `AUDIO_MIX`. */
		| { type: 'soundMix'; level: AudioMixLevel };
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { getContext } from '../game/context';
	import { AUDIO_MIX } from '../game/constants';
	import { sound, pickVariant, AMBIENCE_NAMES, MUSIC_NAMES, PHRASE_NAMES } from '../game/sound';

	/**
	 * Traduit les événements du jeu en lectures sonores — ET RIEN D'AUTRE.
	 *
	 * Ce composant ne décide jamais QUAND un son doit sortir : il reçoit des
	 * événements émis par les handlers de book. C'est ce qui garde la chaîne
	 * Stake intacte — `book → bookEvent → handler → emitterEvent → composant` —
	 * et évite un second ordonnanceur qui aurait sa propre idée du déroulé.
	 *
	 * Le mixage ne fait pas exception : `soundMix` dit QUEL niveau appliquer,
	 * c'est le handler qui dit QUAND. Rien ici n'observe l'état du jeu.
	 *
	 * ── POURQUOI PAS L'ADAPTATEUR DU PACK ───────────────────────────────────
	 * Le pack livre un `audio-director.js` qui gère variantes, temps de garde et
	 * limite de voix par bus. Les variantes sont reprises (`pickVariant`), le
	 * reste ne l'est pas : `utils-sound` possède déjà les lecteurs, le volume et
	 * le mute, et empiler un second gestionnaire par-dessus irait contre la règle
	 * du projet sur les systèmes audio parallèles. Si un besoin de temps de garde
	 * ou de limitation de voix se démontre à l'écoute, il viendra se greffer ici.
	 */
	const context = getContext();

	/**
	 * ── LE MIX EST UN ÉTAT, PAS UN GESTE ────────────────────────────────────
	 *
	 * `sound.fade` du SDK ne lit aucun volume : on lui donne les DEUX bornes. Le
	 * niveau courant de chaque fond doit donc être connu de quelqu'un, et ce
	 * quelqu'un est cette table. Ce n'est pas une seconde source de vérité sur le
	 * volume : le réglage du joueur appartient entièrement au SDK, qui multiplie
	 * ce facteur par le gain du pack et par son propre volume.
	 *
	 * DEUX PIÈGES DE HOWLER justifient qu'on passe toujours par `fadeTo` :
	 *
	 *   durée nulle   `len` est un diviseur — le volume devient `NaN`
	 *   delta nul     la condition d'arrêt est une inégalité stricte : l'intervalle
	 *                 tourne indéfiniment, et un appel par spin les empile
	 *
	 * Les deux se règlent au même endroit : on ne lance pas de fondu qui n'a rien
	 * à faire, et « immédiat » veut dire court, pas zéro.
	 */
	let level: AudioMixLevel = 'play';
	let welcomeTimer: ReturnType<typeof setTimeout> | undefined;

	/** Facteur appliqué à chaque fond. Un son absent de la table est à `1`. */
	const applied = new Map<SoundName, number>();

	const fadeTo = (name: SoundName, target: number, duration: number) => {
		const from = applied.get(name) ?? 1;
		if (from === target) return;

		applied.set(name, target);
		sound.fade({ name, from, to: target, duration });
	};

	const levelsFor = (value: AudioMixLevel) => AUDIO_MIX.levels[value];

	/**
	 * Remet les fonds au niveau demandé, qu'ils jouent ou non — sauf la musique
	 * qui s'efface (`outgoing`) : la remonter annulerait sa sortie. Une remontée
	 * prend `riseDuration`, une descente `duration`.
	 */
	const applyMix = (next: AudioMixLevel, duration: number) => {
		const { music, ambience } = levelsFor(next);
		const fadeFor = (name: SoundName, target: number) =>
			fadeTo(name, target, target > (applied.get(name) ?? 1) ? Math.max(duration, AUDIO_MIX.riseDuration) : duration);
		MUSIC_NAMES.filter((name) => name !== outgoing).forEach((name) => fadeFor(name, music));
		AMBIENCE_NAMES.forEach((name) => fadeFor(name, ambience));
		level = next;
	};

	/**
	 * Un fond qui DÉMARRE naît à plein niveau — le SDK crée chaque son à
	 * `soundVolume = 1`. Sans ce rattrapage, entrer en Bonus pendant un panneau de
	 * gain ferait surgir la musique bonus en force sous le jingle.
	 */
	const alignToMix = (name: SoundName, target: number) => {
		// Un fond DÉJÀ suivi garde son facteur : `players.music` met l'ancienne
		// piste en pause sans l'oublier, et y revenir ne la fait pas renaître. Le
		// remettre à `1` ici provoquerait un bond de volume à chaque bascule.
		if (!applied.has(name)) applied.set(name, 1);
		fadeTo(name, target, AUDIO_MIX.snapDuration);
	};

	/**
	 * Le fond de mode : une ambiance à la fois, comme pour la musique.
	 *
	 * Sans cette exclusivité, `ambience_base` et `ambience_bonus` tournaient
	 * ENSEMBLE dès la première entrée en Bonus, et pour tout le reste de la
	 * session : `players.loop` superpose, il ne remplace pas. C'est voulu pour une
	 * cascade et un décompte, qui doivent pouvoir se recouvrir — mais une ambiance
	 * est un fond de mode, et deux fonds de mode ne vont jamais ensemble.
	 */
	const playAmbience = (name: AmbienceName) => {
		AMBIENCE_NAMES.filter((other) => other !== name).forEach((other) => {
			sound.stop({ name: other });
			applied.delete(other);
		});

		sound.players.loop.play({ name });
		alignToMix(name, levelsFor(level).ambience);
	};

	/**
	 * UNE musique à la fois, toujours lancée depuis son début. Les autres pistes
	 * sont ARRÊTÉES, pas mises en pause : `players.music` gardait les anciennes
	 * pistes en pause sur le même Howl, et reprendre un sprite en boucle mis en
	 * pause est fragile (lecture HTML5 sur mobile : la boucle peut déborder sur la
	 * piste voisine du fichier, d'où deux musiques entendues ensemble).
	 */
	const startMusic = (name: MusicName) => {
		MUSIC_NAMES.filter((other) => other !== name).forEach((other) => {
			sound.stop({ name: other });
			applied.delete(other);
		});
		sound.players.music.play({ name });
		current = name;
	};

	/**
	 * ENCHAÎNEMENT — la musique en cours s'efface (`AUDIO_MIX.musicOutMs`), puis
	 * la suivante part de zéro et monte (`musicInMs`) jusqu'au niveau du mix.
	 * Avant : coupure sèche, et la nouvelle piste surgissait à plein niveau
	 * par-dessus le jingle de transition — deux musiques en même temps.
	 * Redemander la piste en cours (chaque `reveal` le fait) ne fait rien ; une
	 * demande pendant l'enchaînement remplace la piste attendue.
	 */
	let current: MusicName | undefined;
	let outgoing: MusicName | undefined;
	let wanted: MusicName | undefined;
	let switching: ReturnType<typeof setTimeout> | undefined;

	const playMusic = (name: MusicName) => {
		if (name === (switching ? wanted : current)) return;
		wanted = name;
		if (switching) return;
		if (!current) {
			startMusic(name);
			alignToMix(name, levelsFor(level).music);
			return;
		}
		outgoing = current;
		fadeTo(outgoing, 0, AUDIO_MIX.musicOutMs);
		switching = setTimeout(() => {
			switching = undefined;
			outgoing = undefined;
			const next = wanted!;
			startMusic(next);
			// Départ à zéro. Le SDK crée la piste à plein niveau, et un fondu 0 → 0
			// (mix `win`) ne ferait rien : le silence est posé directement (le SDK
			// pose le volume quand les deux bornes sont égales), puis `fadeTo`
			// part de `applied`.
			sound.fade({ name: next, from: 0, to: 0, duration: AUDIO_MIX.snapDuration });
			applied.set(next, 0);
			fadeTo(next, levelsFor(level).music, AUDIO_MIX.musicInMs);
		}, AUDIO_MIX.musicOutMs);
	};

	/**
	 * Phrases en train de s'effacer. Un fondu très court puis l'arrêt : couper
	 * net claquerait. Si la même phrase est rejouée pendant le fondu, l'ancienne
	 * est arrêtée d'abord — sinon `players.once` la croirait encore en cours et
	 * ignorerait la nouvelle, que le minuteur arrêterait ensuite.
	 */
	const cutting = new Map<SoundName, ReturnType<typeof setTimeout>>();

	const finishCut = (name: SoundName) => {
		clearTimeout(cutting.get(name));
		cutting.delete(name);
		sound.stop({ name });
	};

	const cutPhrases = () => {
		PHRASE_NAMES.forEach((name) => {
			if (cutting.has(name)) return;
			// Sans effet si la phrase ne joue pas : le SDK ignore un nom inconnu.
			sound.fade({ name, from: 1, to: 0, duration: AUDIO_MIX.phraseCutMs });
			cutting.set(name, setTimeout(() => finishCut(name), AUDIO_MIX.phraseCutMs));
		});
	};

	const playOnce = (name: SoundName, forcePlay?: boolean) => {
		if (cutting.has(name)) finishCut(name);
		sound.players.once.play({ name, forcePlay });
	};

	context.eventEmitter.subscribeOnMount({
		// Interface Stake : un clic botanique du site pour tout bouton, et le même
		// pour le Spin — le départ du spin a déjà son propre son au `reveal`.
		soundPressGeneral: () => sound.players.once.play({ name: pickVariant('ui_click') }),
		soundPressBet: () => sound.players.once.play({ name: pickVariant('ui_click') }),
		soundMusic: ({ name }) => playMusic(name),
		soundAmbience: ({ name }) => playAmbience(name),
		soundLoop: ({ name }) => sound.players.loop.play({ name }),
		soundOnce: ({ name, forcePlay }) => playOnce(name, forcePlay),
		soundVariant: ({ family }) => playOnce(pickVariant(family)),
		soundCutPhrases: () => cutPhrases(),
		soundStop: ({ name }) => {
			sound.stop({ name });
			// Le SDK oublie le son : son prochain départ repartira de `1`.
			applied.delete(name);
		},
		soundMix: ({ level: next }) => {
			// Le jeu a repris la main sur le mix : la remontée d'après l'accueil
			// ne doit plus passer (elle rallumait la musique sous un gros gain).
			clearTimeout(welcomeTimer);
			applyMix(next, AUDIO_MIX.fadeDuration);
		},
		soundRate: ({ name, rate }) => sound.rate({ name, rate }),
	});

	/**
	 * ACCUEIL — `Sound` n'est monté qu'après l'appui sur l'écran de chargement,
	 * premier moment où le navigateur autorise l'audio. Le fond du jeu démarre,
	 * et la phrase d'accueil du site passe devant lui, fond atténué le temps
	 * qu'elle dure.
	 */
	/*
	 * FILET — la boucle du décompte ne survit JAMAIS au retour au repos :
	 * quoi qu'il arrive au spin (interruption, erreur), elle s'arrête dès que la
	 * machine de pari redevient inactive.
	 */
	$effect(() => {
		if (context.stateXstateDerived.isIdle()) {
			// Une boucle restée ouverte (panneau interrompu) tournerait
			// indéfiniment sous le jeu.
			for (const name of ['win_rollup'] as const) {
				sound.stop({ name });
				applied.delete(name);
			}
		}
	});

	onMount(() => {
		playMusic('music_base');
		// Pas d'ambiance de fond : le souffle continu du site prenait trop de place
		// dans le mixage (retour joueur). Le mécanisme `soundAmbience` reste en
		// place pour une ambiance future.
		applyMix('transition', AUDIO_MIX.snapDuration);
		sound.players.once.play({ name: 'sting_welcome' });
		welcomeTimer = setTimeout(() => applyMix('play', AUDIO_MIX.fadeDuration), AUDIO_MIX.welcomeMs);
		return () => {
			clearTimeout(welcomeTimer);
			clearTimeout(switching);
		};
	});
</script>
