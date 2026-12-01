<script lang="ts">
	import { onMount } from 'svelte';
	import { Sprite } from 'pixi-svelte';

	import { BOARD_LIGHTS, BOARD_SIZES } from '../game/constants';
	import { BOARD_LIGHT_PALETTES, sampleBoardLights } from '../game/boardLights';
	import { stateGame } from '../game/stateGame.svelte';
	import { stateWinFx } from '../game/stateWinFx.svelte';

	/**
	 * LUMIÈRES DU CADRE BIOLUMINESCENT — capsules, halos et liseré de la
	 * livraison (`INTEGRATION.md`), animés par ses courbes (`sampleBoardLights`).
	 *
	 *   repos   les capsules respirent doucement, ambre ;
	 *   gain    à chaque connexion, une vague dorée remonte depuis le milieu
	 *           inférieur et s'éteint en moins d'une seconde ;
	 *   Bonus   l'entrée déploie un éclairage violet et menthe, puis une
	 *           respiration plus douce, jusqu'au retour en jeu de base.
	 *
	 * Fusion ADDITIVE à opacité réduite (le mode Écran demanderait les modes de
	 * fusion avancés de PIXI). Même repère que le cadre : la toile 1254 px est
	 * posée à l'échelle `largeur de grille / 898` sur l'ouverture.
	 *
	 * Purement visuel : il ne lit que des instants (début d'un gain, mode Bonus).
	 */
	const L = BOARD_LIGHTS;
	const scale = BOARD_SIZES.width / L.grid;
	const at = (v: number, center: number) => center + (v - L.canvas / 2) * scale;
	const cx = BOARD_SIZES.width / 2;
	const cy = BOARD_SIZES.height / 2;

	let now = $state(0);
	const start = performance.now();
	let gainAt = $state(-Infinity);
	let bonusAt = $state(-Infinity);

	onMount(() => {
		let frame = 0;
		const step = (time: number) => {
			now = time - start;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	// Début d'un gain : la mise en avant d'une connexion s'allume.
	let winWas = false;
	$effect(() => {
		const active = stateWinFx.active;
		if (active && !winWas) gainAt = performance.now() - start;
		winWas = active;
	});
	// Entrée et sortie du Bonus.
	let bonusWas = false;
	$effect(() => {
		const bonus = stateGame.gameType === 'freegame';
		if (bonus && !bonusWas) bonusAt = performance.now() - start;
		if (!bonus && bonusWas) bonusAt = -Infinity;
		bonusWas = bonus;
	});

	const lighting = $derived(sampleBoardLights(now, { gainAt, bonusAt }));
	const channels = ['idle', 'gain', 'bonus'] as const;
	/** Part de la valeur d'une capsule reportée sur son halo (55 % au repos, 95 % en Bonus). */
	const HALO_SHARE = { idle: 0.55, gain: 0.75, bonus: 0.95 } as const;
</script>

<!-- Liseré : doré au gain, violet en Bonus. -->
{#each [{ alpha: lighting.rim.gain, tint: BOARD_LIGHT_PALETTES.gain[0] }, { alpha: lighting.rim.bonus, tint: BOARD_LIGHT_PALETTES.bonus[0] }] as rim, i (i)}
	{#if rim.alpha > 0.005}
		<Sprite
			key="boardRim"
			anchor={0.5}
			x={cx}
			y={cy}
			width={L.canvas * scale}
			height={L.canvas * scale}
			tint={rim.tint}
			alpha={rim.alpha}
			blendMode="add"
		/>
	{/if}
{/each}

{#each L.lamps as lamp, index (lamp.id)}
	{@const state = lighting.lamps[index]}
	{@const corner = index % 2 === 0}
	{#each channels as channel (channel)}
		{@const value = state[channel]}
		{#if value > 0.005}
			{@const tint = BOARD_LIGHT_PALETTES[channel][corner ? 0 : 1]}
			<Sprite
				key="boardHalo"
				anchor={0.5}
				x={at(lamp.x, cx)}
				y={at(lamp.y, cy)}
				width={lamp.halo * state.haloScale * scale}
				height={lamp.halo * state.haloScale * scale}
				{tint}
				alpha={value * HALO_SHARE[channel]}
				blendMode="add"
			/>
			<Sprite
				key={`lamp-${lamp.id}`}
				anchor={0.5}
				x={at(lamp.x, cx)}
				y={at(lamp.y, cy)}
				width={L.lampSize * scale}
				height={L.lampSize * scale}
				{tint}
				alpha={value}
				blendMode="add"
			/>
		{/if}
	{/each}
{/each}
