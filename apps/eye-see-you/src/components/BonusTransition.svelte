<script lang="ts" module>
	/**
	 * `smokeCover` : la fumée monte ; se résout quand elle COUVRE tout l'écran
	 * (le handler bascule alors la scène). `smokeReveal` : elle se dissipe ; se
	 * résout quand il n'en reste rien.
	 */
	export type EmitterEventBonusTransition = { type: 'smokeCover' } | { type: 'smokeReveal' };
</script>

<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { Assets, type Spritesheet, type Texture } from 'pixi.js';
	import { BaseSprite } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import { smokeSheets } from '../game/assets';
	import { getContext } from '../game/context';
	import { stateBonus } from '../game/stateBonus.svelte';

	/**
	 * TRANSITION JEU DE BASE ↔ BONUS — fumée livrée, image par image, cadrage
	 * fixe : elle entre en bas à gauche, couvre tout, puis se dissipe. Espace
	 * ÉCRAN, en « cover ». Son image est ajoutée à la scène quand elle commence :
	 * elle passe donc devant tout ce qui est déjà affiché, barre comprise.
	 *
	 * L'`AnimatedSprite` du SDK ne sait que jouer d'une traite (`play`) : ici la
	 * lecture s'arrête sur le palier opaque, le temps que le handler change la
	 * scène, d'où un `BaseSprite` dont l'image suit le ticker de l'app.
	 *
	 * Mémoire : une seule planche (celle de l'orientation, ~14 Mio décodés),
	 * chargée une fois le jeu affiché ; l'autre n'est demandée que si l'écran
	 * tourne, et remplace la première. À la carte graphique, elle n'existe que
	 * pendant la transition. Pas encore arrivée : pas de fumée, jamais d'attente.
	 *
	 * Jamais bloquée : sans `smokeReveal`, elle se dissipe seule après
	 * `SMOKE.maxHold` ; nouvel appel ou démontage closent les attentes en cours.
	 */
	const context = getContext();

	/**
	 * Images (`scripts/prepare-transition.py`) : 0 à 72 l'arrivée, 73 à 83 le
	 * palier entièrement opaque, 84 à 124 la dissipation. Durées en secondes à
	 * vitesse normale, divisées par `timeScale()` en turbo. `drift` : images par
	 * seconde pendant l'attente, pour que le voile ne se fige pas.
	 */
	const SMOKE = {
		opaque: 73,
		opaqueEnd: 83,
		end: 124,
		cover: 0.85,
		reveal: 0.95,
		drift: 8,
		maxHold: 2.5,
		// La fumée est grise : violet de la scène, ou gris chaud de la livraison, qui est
		// celui de la palette Graphite. Change sous le palier opaque.
		tint: { base: [0x80, 0x5c, 0xcc], bonus: [0xac, 0xa1, 0x98] },
		tintFade: 0.15,
	} as const;

	type Format = keyof typeof smokeSheets;

	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const format = $derived<Format>(canvas.width >= canvas.height ? 'wide' : 'tall');

	let ready: { format: Format; frames: Texture[] } | null = null;
	let playing = $state.raw<Texture[] | null>(null);
	let index = $state(0);
	let graphite = $state(0); // 0 = teinte de la base, 1 = teinte du bonus

	let position = 0;
	let held = 0;
	let revealing = false;
	let oncovered = () => {};
	let oncleared = () => {};

	const load = async (wanted: Format) => {
		try {
			if (ready?.format !== wanted) {
				const sheet = await Assets.load<Spritesheet>(smokeSheets[wanted]);
				if (wanted !== format) return; // l'écran a tourné entre-temps
				ready = { format: wanted, frames: Object.values(sheet.textures) };
			}
			const other = smokeSheets[wanted === 'wide' ? 'tall' : 'wide'];
			if (!playing && Assets.cache.has(other)) await Assets.unload(other);
		} catch (error) {
			console.error('smoke', error);
		}
	};
	$effect(() => {
		// Jamais pendant une transition : elle finit sur la planche en cours.
		if (!playing) void load(format);
	});

	const close = () => {
		ticker?.remove(step);
		const source = playing?.[0].source;
		playing = null;
		// Rend la mémoire graphique tout de suite (Pixi attendrait une minute),
		// une fois l'image retirée : encore affichée, elle serait renvoyée.
		if (source) void tick().then(() => playing?.[0].source !== source && source.unload());
		oncovered();
		oncleared();
	};

	const scenePalette = () => (stateBonus.active ? 1 : 0);

	const step = () => {
		if (!playing || !ticker) return;
		const seconds = (ticker.deltaMS / 1000) * stateBetDerived.timeScale();
		if (position >= SMOKE.opaque && position <= SMOKE.opaqueEnd) {
			const gap = scenePalette() - graphite;
			graphite += Math.sign(gap) * Math.min(Math.abs(gap), seconds / SMOKE.tintFade);
		}
		if (position < SMOKE.opaque) {
			position = Math.min(SMOKE.opaque, position + (seconds * SMOKE.opaque) / SMOKE.cover);
			if (position === SMOKE.opaque) oncovered();
		} else if (revealing || held > SMOKE.maxHold) {
			position += (seconds * (SMOKE.end - SMOKE.opaque)) / SMOKE.reveal;
		} else {
			held += seconds;
			position = Math.min(SMOKE.opaqueEnd, position + seconds * SMOKE.drift);
		}
		if (position >= SMOKE.end) close();
		else index = Math.floor(position);
	};

	const ticker = context.stateApp.pixiApplication?.ticker;
	onDestroy(close);

	context.eventEmitter.subscribeOnMount({
		smokeCover: () => {
			close();
			if (!ready) return;
			const { frames } = ready;
			// Envoi à la carte graphique AVANT la première image : pas d'à-coup en route.
			context.stateApp.pixiApplication?.renderer.texture.initSource(frames[0].source);
			position = index = held = 0;
			revealing = false;
			graphite = scenePalette();
			playing = frames;
			ticker?.add(step);
			return new Promise<void>((resolve) => (oncovered = resolve));
		},
		smokeReveal: () => {
			if (!playing) return;
			revealing = true;
			return new Promise<void>((resolve) => (oncleared = resolve));
		},
	});

	const texture = $derived(playing?.[index]);
	// 1 % de débord : le bord de l'image reste hors de l'écran.
	const scale = $derived(texture ? Math.max(canvas.width / texture.width, canvas.height / texture.height) * 1.01 : 1);
	const tint = $derived(
		SMOKE.tint.base.reduce(
			(color, value, i) => color * 256 + Math.round(value + (SMOKE.tint.bonus[i] - value) * graphite),
			0,
		),
	);
</script>

{#if texture}
	<!-- `static` : rien ne se presse à travers la fumée. -->
	<BaseSprite
		{texture}
		{scale}
		anchor={0.5}
		x={canvas.width / 2}
		y={canvas.height / 2}
		{tint}
		eventMode="static"
	/>
{/if}
