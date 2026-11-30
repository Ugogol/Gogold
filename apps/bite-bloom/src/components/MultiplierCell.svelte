<script lang="ts" module>
	import * as PIXI from 'pixi.js';

	import { MULTIPLIER_CELL as M } from '../game/constants';

	export type MultiplierLayer = 'back' | 'glow' | 'front';

	const clamp = (x: number) => Math.max(0, Math.min(1, x));
	const smooth = (t: number) => {
		const x = clamp(t);
		return x * x * (3 - 2 * x);
	};

	/** Bandes horizontales d'une pose de fond, partagées par toutes les cases. */
	const stripCache = new Map<PIXI.Texture, PIXI.Texture[]>();
	const stripsOf = (texture: PIXI.Texture) => {
		let strips = stripCache.get(texture);
		if (!strips) {
			const { x, y, width, height } = texture.frame;
			const h = height / M.wipeStrips;
			strips = Array.from(
				{ length: M.wipeStrips },
				(_, i) => new PIXI.Texture({ source: texture.source, frame: new PIXI.Rectangle(x, y + i * h, width, h) }),
			);
			stripCache.set(texture, strips);
		}
		return strips;
	};
</script>

<script lang="ts">
	import { BaseSprite, Container, Graphics, Sprite, getContextApp } from 'pixi-svelte';

	import { CELL_SIZE } from '../game/constants';
	import type { UpgradeFrames } from '../game/multiplierAnimations.svelte';

	/**
	 * UNE CASE À MULTIPLICATEUR v8, UN CALQUE :
	 *
	 *   back   la pierre colorée du palier, SOUS le symbole ;
	 *   glow   lueur de la couleur du palier — lumière sur les bords de la pierre
	 *          et halo doux au-dehors — qui respire, plus forte à chaque palier ;
	 *          dès ×256, quelques éclats montent le long des bords (ceux des
	 *          transitions du pack). Au-dessus de TOUTES les pierres (une case
	 *          voisine ne la coupe pas), sous les symboles ;
	 *   front  rebord sculpté, chiffre et lueurs, SOUS le symbole (il passe devant).
	 *
	 * Au repos : les poses fixes du pack. Pendant une MONTÉE d'un palier dont
	 * l'animation est en mémoire (`frames`) : ses images, les deux calques au
	 * même index sur la même horloge (consigne du pack). Sinon — retour à la
	 * case classique, saut de plusieurs paliers, montée pas encore chargée — la
	 * transition dessinée du lecteur du pack (`motion-renderer.js`) : la nouvelle
	 * pierre monte du bas en vague à bord doux avec une bande de lumière, le
	 * premier plan passe en fondu.
	 *
	 * Purement visuel : `from` → `to` viennent du Book (`MultiplierGrid`).
	 */
	type Props = {
		layer: MultiplierLayer;
		x: number;
		y: number;
		from: number;
		to: number;
		p: number;
		frames: UpgradeFrames | undefined;
		/** Horloge commune (s) : respiration de la lueur. */
		time: number;
	};
	const props: Props = $props();
	const { stateApp } = getContextApp();

	const scale = CELL_SIZE / M.frame;
	const idle = $derived(props.from === props.to || props.p >= 1);

	/**
	 * Image de la montée animée (30 images/s, la dernière est la pose d'arrivée).
	 * Position CONTINUE : l'image suivante est fondue par-dessus selon la
	 * fraction écoulée, comme `FrameAnimation` — à 30 i/s, les images tenues
	 * deux rafraîchissements se voyaient comme une saccade.
	 */
	const framePosition = $derived(props.frames ? Math.min(1, props.p) * (props.frames.back.length - 1) : 0);
	const frameIndex = $derived(Math.floor(framePosition));
	const frameBlend = $derived(framePosition - frameIndex);
	const nextFrame = $derived(props.frames ? Math.min(frameIndex + 1, props.frames.back.length - 1) : 0);

	/** Vague (`blendStone`) : bord de la nouvelle pierre, du bas vers le haut. */
	const phase = $derived(smooth((props.p - 0.1) / 0.56));
	const edge = $derived(-0.065 + 1.13 * phase);
	const strips = $derived.by(() => {
		if (idle || props.frames) return [];
		const texture = stateApp.loadedAssets?.[`mcell-back-${props.to}`] as PIXI.Texture | undefined;
		if (!texture) return [];
		const textures = stripsOf(texture);
		return textures.map((strip, i) => {
			const mid = (i + 0.5) / M.wipeStrips;
			const d = edge - (1 - mid);
			return { strip, i, alpha: smooth((d + 0.055) / 0.11) };
		});
	});
	const band = $derived.by(() => {
		if (idle || props.frames || props.to === 1) return null;
		const k = Math.round(Math.log2(props.to));
		return {
			y: (1 - edge - 0.5) * CELL_SIZE,
			alpha: Math.sin(Math.PI * phase) * (props.to === 4096 ? M.bandAlphaMax : M.bandAlpha),
			tint: M.secondary[k - 1],
		};
	});
	const fade = $derived(props.to === 1 ? smooth(props.p) : smooth((props.p - 0.08) / 0.6));

	/** Lueur d'une valeur : couleur, intensité (croît avec le palier) et respiration. */
	const glowOf = (value: number, weight: number) => {
		if (value <= 1 || weight <= 0.001) return null;
		const k = Math.round(Math.log2(value));
		const breath = 1 + (value >= 128 ? M.glow.breathHigh : M.glow.breath) * Math.sin((Math.PI * 2 * props.time) / M.glow.loopS + k);
		const strength = M.glow.min + (M.glow.max - M.glow.min) * ((k - 1) / 11);
		return { value, tint: M.secondary[k - 1], alpha: Math.min(1, strength * breath * weight) };
	};
	const glows = $derived(
		idle ? [glowOf(props.to, 1)] : [glowOf(props.from, 1 - smooth(props.p)), glowOf(props.to, smooth(props.p))],
	);
	const glowSize = (CELL_SIZE * M.frame) / M.glow.cell;

	/** Éclats qui montent le long des bords (`glints` du lecteur du pack), dès `glintsFrom`. */
	const drawGlints = (g: PIXI.Graphics) => {
		g.clear();
		const value = props.to;
		if (value < M.glow.glintsFrom || !idle) return;
		const count = value >= 4096 ? 8 : 6;
		const q = (props.time / M.glow.glintS) % 1;
		const env = Math.sin(Math.PI * q) ** 2;
		const at = (v: number) => ((v - 256) / 512) * CELL_SIZE;
		for (let i = 0; i < count; i++) {
			const side = i % 2 ? 1 : -1;
			const row = Math.floor(i / 2);
			const local = Math.max(0, Math.min(1, (q - row * 0.085) / 0.68));
			const f = Math.sin(Math.PI * local) ** 2;
			const alpha = f * env * (value >= 4096 ? 0.85 : 0.6);
			if (alpha < 0.02) continue;
			const x = at(256 + side * (207 - 13 * Math.sin(Math.PI * local) + row * 2));
			const y = at(432 - local * (320 - row * 16));
			const length = ((5 + 8 * f) / 512) * CELL_SIZE;
			const r = ((1.8 + f * 0.6) / 512) * CELL_SIZE;
			g.moveTo(x, y + length)
				.lineTo(x - (side * 2 * CELL_SIZE) / 512, y)
				.stroke({ color: 0xfff4cb, alpha, width: (1.8 / 512) * CELL_SIZE * 1.6, cap: 'round' });
			g.circle(x, y, r * 1.4).fill({ color: 0xfff9df, alpha });
		}
	};
</script>

<Container x={props.x} y={props.y}>
	{#if props.layer === 'glow'}
		{#each glows as glow, i (i)}
			{#if glow}
				<Sprite key="mcell-glow" anchor={0.5} width={glowSize} height={glowSize} tint={glow.tint} alpha={glow.alpha} blendMode="add" />
			{/if}
		{/each}
		{#if props.to >= M.glow.glintsFrom}
			<Graphics draw={drawGlints} blendMode="add" />
		{/if}
	{:else if props.layer === 'back'}
		{#if idle}
			{#if props.to > 1}
				<Sprite key={`mcell-back-${props.to}`} anchor={0.5} {scale} />
			{/if}
		{:else if props.frames}
			<BaseSprite texture={props.frames.back[frameIndex]} anchor={0.5} {scale} />
			{#if frameBlend > 0.01 && nextFrame !== frameIndex}
				<BaseSprite texture={props.frames.back[nextFrame]} anchor={0.5} {scale} alpha={frameBlend} />
			{/if}
		{:else}
			{#if props.from > 1}
				<Sprite key={`mcell-back-${props.from}`} anchor={0.5} {scale} />
			{/if}
			{#each strips as s (s.i)}
				{#if s.alpha > 0.001}
					<BaseSprite
						texture={s.strip}
						anchor={{ x: 0.5, y: 0 }}
						y={-CELL_SIZE / 2 + (s.i * CELL_SIZE) / M.wipeStrips}
						{scale}
						alpha={s.alpha}
					/>
				{/if}
			{/each}
			{#if band && band.alpha > 0.01}
				<Sprite
					key="mcell-band"
					anchor={0.5}
					y={band.y}
					width={CELL_SIZE}
					height={CELL_SIZE * 0.24}
					tint={band.tint}
					alpha={band.alpha}
					blendMode="add"
				/>
			{/if}
		{/if}
	{:else if idle}
		{#if props.to > 1}
			<Sprite key={`mcell-front-${props.to}`} anchor={0.5} {scale} />
		{/if}
	{:else if props.frames}
		<BaseSprite texture={props.frames.front[frameIndex]} anchor={0.5} {scale} />
		{#if frameBlend > 0.01 && nextFrame !== frameIndex}
			<BaseSprite texture={props.frames.front[nextFrame]} anchor={0.5} {scale} alpha={frameBlend} />
		{/if}
	{:else}
		{#if props.from > 1 && fade < 1}
			<Sprite key={`mcell-front-${props.from}`} anchor={0.5} {scale} alpha={1 - fade} />
		{/if}
		{#if props.to > 1 && fade > 0}
			<Sprite key={`mcell-front-${props.to}`} anchor={0.5} {scale} alpha={fade} />
		{/if}
	{/if}
</Container>
