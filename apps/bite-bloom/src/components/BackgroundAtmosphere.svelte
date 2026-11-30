<script lang="ts">
	import { BaseSprite } from 'pixi-svelte';

	import { BACKGROUND_ART, BACKGROUND_ATMOSPHERE } from '../game/constants';
	import { atmosphereTextures } from '../game/atmosphereTextures';

	/**
	 * ATMOSPHÈRE DU DÉCOR — lumière et poussière, en repère du décor (px de la
	 * peinture d'origine), à l'intérieur du conteneur de `Background`.
	 *
	 *   `back`   derrière le premier plan : halos des lunes, brume lumineuse de
	 *            l'horizon qui respire
	 *   `front`  devant le premier plan : rayons de lumière obliques qui
	 *            pulsent doucement, poussière en trois profondeurs (fine et
	 *            lente au loin, gros points flous tout près), plus vive quand
	 *            elle traverse un rayon
	 *
	 * Tout est additif, teinté dans la palette du décor, et tiré d'une suite
	 * pseudo-aléatoire FIXE : le décor est le même à chaque chargement. Purement
	 * décoratif, rien ne dépend d'un résultat.
	 */
	type Props = { now: number; layer: 'back' | 'front'; mode: 'base' | 'bonus' };
	const props: Props = $props();

	const textures = atmosphereTextures();
	const TAU = Math.PI * 2;
	const spec = $derived(BACKGROUND_ATMOSPHERE[props.mode]);
	const seconds = $derived(props.now / 1000);

	const seeded = (seed: number) => () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};

	type Mote = { x: number; y: number; size: number; alpha: number; rise: number; drift: number; sway: number; phase: number; tint: number };

	const makeDust = (mode: 'base' | 'bonus') =>
		BACKGROUND_ATMOSPHERE[mode].dust.flatMap((depth, index) => {
			const random = seeded(31 + index * 7 + (mode === 'bonus' ? 101 : 0));
			return Array.from({ length: depth.count }, (): Mote => ({
				x: random() * BACKGROUND_ART.width,
				y: random() * BACKGROUND_ART.height,
				size: depth.size[0] + random() * (depth.size[1] - depth.size[0]),
				alpha: depth.alpha[0] + random() * (depth.alpha[1] - depth.alpha[0]),
				rise: depth.rise[0] + random() * (depth.rise[1] - depth.rise[0]),
				drift: depth.drift,
				sway: depth.sway * (0.5 + random()),
				phase: random() * TAU,
				tint: depth.tints[Math.floor(random() * depth.tints.length)],
			}));
		});
	const dust = { base: makeDust('base'), bonus: makeDust('bonus') };

	/** Rayons à l'instant présent : angle, pulsation. */
	const shafts = $derived(
		spec.shafts.map((shaft) => {
			const pulse = 0.5 + 0.5 * Math.sin((props.now / shaft.periodMs) * TAU + shaft.phase);
			return {
				...shaft,
				angle: spec.shaftAngle + 0.012 * Math.sin((props.now / (shaft.periodMs * 1.7)) * TAU + shaft.phase),
				alpha: shaft.alpha * (0.45 + 0.55 * pulse),
			};
		}),
	);

	/** Éclat d'une poussière quand elle traverse un rayon (0..1). */
	const inLight = (x: number, y: number) => {
		let light = 0;
		for (const shaft of shafts) {
			const dx = x - shaft.x;
			const dy = y - spec.shaftTop;
			const c = Math.cos(shaft.angle);
			const s = Math.sin(shaft.angle);
			const across = dx * c + dy * s;
			const along = -dx * s + dy * c;
			if (along < 0 || along > shaft.length) continue;
			const half = shaft.width / 2;
			if (Math.abs(across) < half) light = Math.max(light, (1 - Math.abs(across) / half) * (shaft.alpha / 0.17));
		}
		return Math.min(1, light);
	};

	const motes = $derived(
		dust[props.mode].map((mote) => {
			const h = BACKGROUND_ART.height + 80;
			const w = BACKGROUND_ART.width + 80;
			const travel = (((mote.y - mote.rise * seconds) % h) + h) % h - 40;
			const x =
				((((mote.x + mote.drift * seconds + mote.sway * Math.sin(seconds * 0.35 + mote.phase)) % w) + w) % w) - 40;
			const twinkle = 0.6 + 0.4 * Math.sin(seconds * 0.9 + mote.phase * 2);
			const boost = 1 + spec.dustLightBoost * inLight(x, travel);
			return { x, y: travel, size: mote.size, tint: mote.tint, alpha: Math.min(1, mote.alpha * twinkle * boost) };
		}),
	);

	const breath = (periodMs: number, phase = 0) => 0.5 + 0.5 * Math.sin((props.now / periodMs) * TAU + phase);
</script>

{#if props.layer === 'back'}
	{#each spec.halos as halo, i (i)}
		<BaseSprite
			texture={textures.glow}
			anchor={0.5}
			x={halo.x}
			y={halo.y}
			width={halo.width}
			height={halo.height}
			tint={halo.tint}
			alpha={halo.alpha[0] + (halo.alpha[1] - halo.alpha[0]) * breath(halo.periodMs, i)}
			blendMode="add"
		/>
	{/each}
{:else}
	{#each shafts as shaft, i (i)}
		<BaseSprite
			texture={textures.beam}
			anchor={{ x: 0.5, y: 0 }}
			x={shaft.x}
			y={spec.shaftTop}
			width={shaft.width}
			height={shaft.length}
			rotation={shaft.angle}
			tint={spec.shaftTint}
			alpha={shaft.alpha}
			blendMode="add"
		/>
	{/each}
	{#each motes as mote, i (i)}
		<BaseSprite
			texture={textures.glow}
			anchor={0.5}
			x={mote.x}
			y={mote.y}
			width={mote.size}
			height={mote.size}
			tint={mote.tint}
			alpha={mote.alpha}
			blendMode="add"
		/>
	{/each}
{/if}
