<script lang="ts" module>
	/** Le shader n'est compilé qu'une fois pour toute l'app — voir le préchauffage plus bas. */
	let warmed = false;
</script>

<script lang="ts">
	import { onDestroy, onMount, type Snippet } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicInOut } from 'svelte/easing';
	import { Container } from 'pixi-svelte';

	import { SHINE, WIN_FX } from '../game/constants';
	import { ShineFilter } from '../game/shineFilter';
	import { shineCandidate, shineDelay } from '../game/stateShine.svelte';

	/**
	 * REFLET sur ce qu'il enveloppe — voir `SHINE` et `ShineFilter`. Lumière
	 * appliquée au dessin lui-même : aucun élément graphique ajouté.
	 *
	 *   `symbol`  passage déclenché par `stateShine` (un symbole à la fois),
	 *             seulement tant que `armed` (symbole au repos).
	 *
	 * Le filtre n'est posé QUE pendant le passage, et créé au premier : la
	 * grande majorité des symboles n'en porte jamais.
	 */
	type Props = {
		kind: 'symbol';
		armed: boolean;
		/**
		 * CONNEXION : chaque nouvelle valeur (> 0) déclenche flash + reflet rapide
		 * (`WIN_FX`), indépendamment du passage d'ambiance.
		 */
		connectKey?: number;
		/**
		 * CONTOUR (Wild) : chaque nouvelle valeur (> 0) fait faire à une lumière
		 * le tour du bord du dessin — `SHINE.orbit`.
		 */
		orbitKey?: number;
		/** Rythme du turbo du SDK, pour les durées de la connexion. */
		pace?: number;
		/** Marge du filtre, en pixels d'écran : voir `SYMBOL_FILTER_MARGIN`. */
		padding?: number;
		children: Snippet;
	};
	const props: Props = $props();
	const config = $derived(SHINE[props.kind]);

	const sweep = new Tween(0);
	const flash = new Tween(0);
	const orbit = new Tween(-1);
	let orbiting = $state(false);
	let filter = $state<ShineFilter | null>(null);
	let running = $state(false);

	const start = async () => {
		if (running) return;
		filter ??= new ShineFilter({ width: config.width, strength: config.strength });
		running = true;
		await sweep.set(0, { duration: 0 });
		await sweep.set(1, { duration: config.durationMs, easing: cubicInOut });
		running = false;
	};

	$effect(() => {
		if (filter) filter.progress = sweep.current;
	});
	$effect(() => {
		if (filter) filter.flash = flash.current;
	});
	$effect(() => {
		if (filter) filter.orbit = orbit.current;
	});

	/** Contour : la lumière part du haut au milieu et revient à son point de départ. */
	const runOrbit = async () => {
		filter ??= new ShineFilter({ width: config.width, strength: config.strength });
		orbiting = true;
		await orbit.set(0, { duration: 0 });
		await orbit.set(1, { duration: SHINE.orbit.durationMs / (props.pace ?? 1) });
		await orbit.set(-1, { duration: 0 });
		orbiting = false;
	};
	$effect(() => {
		if (props.orbitKey) runOrbit();
	});

	/** Connexion : flash de tout le dessin et reflet RAPIDE, en même temps. */
	const connect = async () => {
		filter ??= new ShineFilter({ width: config.width, strength: config.strength });
		const pace = props.pace ?? 1;
		running = true;
		flash.set(WIN_FX.flash.peak, { duration: WIN_FX.flash.inMs / pace }).then(() =>
			flash.set(0, { duration: WIN_FX.flash.outMs / pace, easing: cubicInOut }),
		);
		await sweep.set(0, { duration: 0 });
		await sweep.set(1, { duration: WIN_FX.sweepMs / pace, easing: cubicInOut });
		running = false;
	};
	$effect(() => {
		if (props.connectKey) connect();
	});

	$effect(() => {
		if (!props.armed) return;
		if (props.kind === 'symbol') return shineCandidate(start);
		let timer = setTimeout(function tick() {
			start();
			timer = setTimeout(tick, shineDelay(config.everyMs));
		}, shineDelay(config.everyMs));
		return () => clearTimeout(timer);
	});

	$effect(() => {
		if (filter) filter.padding = props.padding ?? 0;
	});

	onDestroy(() => filter?.destroy());

	/**
	 * PRÉCHAUFFAGE — la toute première pose d'un filtre compile son shader : une
	 * image de ~40 ms, mesurée au premier reflet, en pleine partie. Le premier
	 * `Shine` monté pose donc son filtre deux images, bande HORS de l'objet
	 * (progression 0 : rien ne change à l'écran), pendant le chargement.
	 */
	onMount(() => {
		if (warmed) return;
		warmed = true;
		filter = new ShineFilter({ width: config.width, strength: config.strength });
		running = true;
		requestAnimationFrame(() => requestAnimationFrame(() => (running = false)));
	});
</script>

<Container filters={(running || orbiting || flash.current > 0.001) && filter ? [filter] : []}>
	{@render props.children()}
</Container>
