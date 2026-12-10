<script lang="ts">
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';

	import { BOARD_DIMENSIONS, SYMBOL_SIZE, WIN_MAX_LEVEL } from '../game/constants';
	import { getContext } from '../game/context';
	import { cellToScene } from '../game/stateScene.svelte';
	import { stateRays } from '../game/stateRays.svelte';
	import { createInkRays } from '../game/vfx/inkRays';

	/**
	 * RAYONS D'ENCRE d'un gros gain (MEGA et plus), dans le décor : ils partent de
	 * derrière le plateau et passent DERRIÈRE les yeux et les volutes. Ni le
	 * panneau, ni les symboles, ni les yeux ne sont voilés. Posé par `Background`
	 * entre le ciel et les yeux ; aucun coût au repos (maillage invisible).
	 */
	const context = getContext();
	const { parent } = getContextParent();

	onMount(() => {
		const rays = createInkRays();
		rays.mesh.blendMode = 'add';
		// `SceneBackdrop` vient de poser ciel prolongé, fond et étoiles (0, 1, 2) : juste devant eux.
		parent.addChildAt(rays.mesh, Math.min(3, parent.children.length));
		const ticker = context.stateApp.pixiApplication?.ticker;
		let turn = 0;
		const tick = () => {
			const alpha = stateRays.alpha.current;
			if (alpha <= 0.002) {
				rays.mesh.visible = false;
				return;
			}
			turn += Math.min(0.05, (ticker?.deltaMS ?? 16) / 1000) * 0.008;
			const centre = cellToScene((BOARD_DIMENSIONS.x - 1) / 2, (BOARD_DIMENSIONS.y - 1) / 2);
			const edge = cellToScene((BOARD_DIMENSIONS.x + 1) / 2, (BOARD_DIMENSIONS.y - 1) / 2);
			rays.mesh.position.set(centre.x, centre.y);
			// En portrait, la scène s'arrête avant le haut de l'écran : les rayons finissent avec elle.
			const full = (stateRays.reach.current / SYMBOL_SIZE) * (edge.x - centre.x);
			const portrait = context.stateLayoutDerived.layoutType() === 'portrait';
			rays.reach(
				portrait ? Math.min(full, centre.y) : full,
				1 / Math.max(0.01, Math.abs(parent.worldTransform.a) * (context.stateApp.pixiApplication?.renderer.resolution ?? 1)),
			);
			// Teintes du décor : lilas des volutes, braise de l'Éclipse pour le MAX.
			if (stateRays.level.current === WIN_MAX_LEVEL) rays.tint(0xff7a2a, 0xffd08a);
			else rays.tint(0x8f4fe6, 0xd3a6ff);
			rays.set({ open: stateRays.open.current, alpha, turn });
		};
		ticker?.add(tick);
		return () => {
			ticker?.remove(tick);
			parent.removeChild(rays.mesh);
			rays.destroy();
		};
	});
</script>
