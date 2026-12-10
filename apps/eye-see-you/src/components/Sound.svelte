<script lang="ts" module>
	import type { AudioMixLevel } from '../game/constants';
	import type { LoopName, MusicName, SoundEffectName, SoundName } from '../game/sound';

	export type EmitterEventSound =
		| { type: 'soundMusic'; name: MusicName }
		| { type: 'soundLoop'; name: LoopName }
		| { type: 'soundOnce'; name: SoundEffectName; forcePlay?: boolean }
		| { type: 'soundStop'; name: SoundName }
		/** Niveau de la musique — voir `AUDIO_MIX`. */
		| { type: 'soundMix'; level: AudioMixLevel };
</script>

<script lang="ts">
	import { onMount } from 'svelte';

	import { AUDIO_MIX } from '../game/constants';
	import { getContext } from '../game/context';
	import { MUSIC_NAMES, sound } from '../game/sound';

	/**
	 * Traduit les événements du jeu en lectures sonores, ET RIEN D'AUTRE : les
	 * handlers et composants disent QUAND, ce composant dit COMMENT. Repris de
	 * BITE BLOOM (`apps/bite-bloom/src/components/Sound.svelte`), réduit à ce
	 * qu'EYE SEE YOU joue : musique enchaînée, boucles, sons, niveau de la
	 * musique. Lecteurs, volume du joueur et mute : `utils-sound` du SDK.
	 * Monté après l'écran de chargement : le navigateur n'autorise le son
	 * qu'après une interaction du joueur.
	 *
	 * Le niveau courant de chaque musique est tenu ici (`applied`) : `sound.fade`
	 * du SDK attend les DEUX bornes. Deux pièges de Howler, évités par `fadeTo` :
	 * un fondu de durée nulle (volume `NaN`) et un fondu sans écart (intervalle
	 * qui ne s'arrête jamais).
	 */
	const context = getContext();

	let level: AudioMixLevel = 'play';
	const applied = new Map<SoundName, number>();

	const fadeTo = (name: SoundName, target: number, duration: number) => {
		const from = applied.get(name) ?? 1;
		if (from === target) return;
		applied.set(name, target);
		sound.fade({ name, from, to: target, duration: Math.max(duration, AUDIO_MIX.snapDuration) });
	};

	let current: MusicName | undefined;
	let outgoing: MusicName | undefined;
	let wanted: MusicName | undefined;
	let switching: ReturnType<typeof setTimeout> | undefined;

	const applyMix = (next: AudioMixLevel) => {
		const target = AUDIO_MIX.levels[next];
		MUSIC_NAMES.filter((name) => name !== outgoing).forEach((name) =>
			fadeTo(
				name,
				target,
				target > (applied.get(name) ?? 1) ? AUDIO_MIX.riseDuration : AUDIO_MIX.fadeDuration,
			),
		);
		level = next;
	};

	/**
	 * Une musique à la fois, toujours depuis son début : les autres sont
	 * ARRÊTÉES, pas mises en pause (reprendre une boucle de sprite en pause est
	 * fragile sur mobile — constat BITE BLOOM).
	 */
	const startMusic = (name: MusicName) => {
		MUSIC_NAMES.filter((other) => other !== name).forEach((other) => {
			sound.stop({ name: other });
			applied.delete(other);
		});
		sound.players.music.play({ name });
		current = name;
	};

	/** L'ancienne s'efface, puis la nouvelle part de zéro et monte au niveau du mix. */
	const playMusic = (name: MusicName) => {
		if (name === (switching ? wanted : current)) return;
		wanted = name;
		if (switching) return;
		if (!current) {
			startMusic(name);
			applied.set(name, 1);
			fadeTo(name, AUDIO_MIX.levels[level], AUDIO_MIX.snapDuration);
			return;
		}
		outgoing = current;
		fadeTo(outgoing, 0, AUDIO_MIX.musicOutMs);
		switching = setTimeout(() => {
			switching = undefined;
			outgoing = undefined;
			const next = wanted!;
			startMusic(next);
			// Le SDK crée la piste à plein niveau : silence posé (bornes égales),
			// puis montée.
			sound.fade({ name: next, from: 0, to: 0, duration: AUDIO_MIX.snapDuration });
			applied.set(next, 0);
			fadeTo(next, AUDIO_MIX.levels[level], AUDIO_MIX.musicInMs);
		}, AUDIO_MIX.musicOutMs);
	};

	const stop = (name: SoundName) => {
		sound.stop({ name });
		applied.delete(name);
	};

	context.eventEmitter.subscribeOnMount({
		soundMusic: ({ name }) => playMusic(name),
		soundLoop: ({ name }) => sound.players.loop.play({ name }),
		soundOnce: ({ name, forcePlay }) => sound.players.once.play({ name, forcePlay }),
		soundStop: ({ name }) => stop(name),
		soundMix: ({ level: next }) => applyMix(next),
	});

	/**
	 * FILET — aucune boucle d'effet ne survit au retour au repos (spin
	 * interrompu, erreur), ni le mix d'un bait ou d'un gros gain.
	 */
	$effect(() => {
		if (context.stateXstateDerived.isIdle()) {
			(['bait_drone', 'bait_heartbeat', 'rollup_tick'] as const).forEach(stop);
			if (level !== 'play') applyMix('play');
		}
	});

	onMount(() => {
		playMusic('music_base');
		return () => clearTimeout(switching);
	});
</script>
