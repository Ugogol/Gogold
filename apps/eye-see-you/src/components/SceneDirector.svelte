<script lang="ts">
	import { getContext } from '../game/context';
	import { createStareBackController } from '../game/scene/follets.mjs';
	import oracleConfig from '../game/scene/oracle_config.json';
	import {
		cellToScene,
		stateScene,
		type SceneController,
		type ScenePower,
	} from '../game/stateScene.svelte';

	/**
	 * DIRECTEUR DE SCÈNE — crée le contrôleur de la livraison quand les yeux et
	 * les follets sont prêts, puis fait avancer la scène à chaque image du
	 * ticker de l'app : poses calculées → fond recoloré → squelettes recalculés.
	 *
	 * Il ne décide d'aucun pouvoir. Les pouvoirs viendront du Math par leurs
	 * bookEvents ; le handler appellera `stateScene.controller.activate(...)`.
	 *
	 * DEV : `window.__eyeSeeYouDev.power('corail', [[reel, row], …])` lance un
	 * pouvoir sur des cases, pour régler la scène sans Math. Absent du build.
	 */
	const context = getContext();

	$effect(() => {
		const { eyes, wisps } = stateScene;
		const ticker = context.stateApp.pixiApplication?.ticker;
		if (!eyes || !wisps || !ticker) return;

		const controller: SceneController = createStareBackController(eyes.skeleton, oracleConfig, {
			overlay: wisps.skeleton,
		});
		stateScene.controller = controller;

		const tick = () => {
			controller.update(ticker.deltaMS / 1000);
			stateScene.backdrop?.update();
			eyes.update(0);
			wisps.update(0);
		};
		ticker.add(tick);

		if (import.meta.env.DEV) {
			(window as unknown as { __eyeSeeYouDev: unknown }).__eyeSeeYouDev = {
				power: (power: ScenePower, cells: [number, number][]) =>
					controller.activate(
						power,
						cells.map(([reel, row]) => ({ id: `${reel}-${row}`, ...cellToScene(reel, row) })),
					),
				release: () => controller.release(),
			};
		}

		return () => {
			ticker.remove(tick);
			if (stateScene.controller === controller) stateScene.controller = null;
		};
	});
</script>
