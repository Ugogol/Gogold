<script lang="ts">
	import _ from 'lodash';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';
	import { BOARD_DIMENSIONS } from '../game/constants';
	import { SPIN_X32_START_MULT } from '../game/config';

	/**
	 * MODES DE SPIN — ce que montre le plateau quand un mode à activer change,
	 * au REPOS seulement. Pendant un spin, la grille est celle du Book.
	 *
	 *   x32 SPINS activé       toutes les cases passent à ×32 d'un coup, gros
	 *                          zoom des badges vers l'écran, son de montée
	 *   x32 SPINS actif         la grille ×32 reste affichée entre deux spins
	 *                          (rétablie sans animation après chaque pari)
	 *   x32 SPINS désactivé    la grille disparaît
	 *   WILD SPINS activé      signal sonore (Wild garanti : pas de grille)
	 *
	 * La valeur ×32 est la règle du mode (`SPIN_X32_START_MULT`), pas un résultat :
	 * chaque spin x32 réannonce sa grille dans le Book.
	 */
	const context = getContext();

	const mode = $derived(stateBet.activeBetModeKey.toUpperCase());
	const idle = $derived(context.stateXstateDerived.isIdle());
	const x32Grid = () =>
		_.range(BOARD_DIMENSIONS.x).map(() => _.range(BOARD_DIMENSIONS.y).map(() => SPIN_X32_START_MULT));

	/** Mode au repos précédent, et grille ×32 actuellement posée par ce composant. */
	let previous = mode;
	let shown = false;

	$effect(() => {
		const current = mode;
		if (!idle) {
			// Le pari en cours pilote la grille ; elle sera rétablie au retour au repos.
			shown = false;
			previous = current;
			return;
		}
		if (current === 'SPIN_X32') {
			if (previous !== 'SPIN_X32') {
				context.eventEmitter.broadcast({ type: 'soundOnce', name: 'multiplier_up' });
				context.eventEmitter.broadcastAsync({ type: 'multiplierGridBoost', grid: x32Grid() });
			} else if (!shown) {
				context.eventEmitter.broadcast({ type: 'multiplierGridUpdate', grid: x32Grid() });
				context.eventEmitter.broadcast({ type: 'multiplierGridShow' });
			}
			shown = true;
		} else {
			if (shown) {
				context.eventEmitter.broadcast({ type: 'multiplierGridClear' });
				context.eventEmitter.broadcast({ type: 'multiplierGridHide' });
				shown = false;
			}
			if (current === 'WILD_SPINS' && previous !== 'WILD_SPINS') {
				context.eventEmitter.broadcast({ type: 'soundOnce', name: 'wild_land_01' });
			}
		}
		previous = current;
	});
</script>
