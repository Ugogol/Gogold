<script lang="ts">
	import _ from 'lodash';

	import { getContext } from '../game/context';
	import { BOARD_DIMENSIONS, IDLE_SHOWCASE } from '../game/constants';
	import type { ReelSymbol } from '../game/stateGame.svelte';
	import { stateIdle } from '../game/stateIdle.svelte';
	import { stateWinFx } from '../game/stateWinFx.svelte';

	/**
	 * VITRINE AU REPOS — quand le joueur ne joue pas, le plateau vit.
	 *
	 * Les symboles posés par un spin restent figés sur la dernière image de
	 * `land` : on les rend à leur boucle de respiration (`static`), puis, à tour
	 * de rôle, quelques-uns jouent l'animation `hover` du pack (état `idleShow`).
	 *
	 * Purement décoratif : seul l'ÉTAT D'AFFICHAGE des symboles change, jamais
	 * leur identité ni la séquence. La boucle ne tourne que quand la machine
	 * XState est au repos, et rend chaque case à `static` dès qu'elle en sort —
	 * le spin suivant repart d'un plateau propre. Le minuteur est une animation
	 * locale, pas un pilotage du jeu.
	 */
	const context = getContext();
	const idle = $derived(context.stateXstateDerived.isIdle());

	const visibleSymbols = (): ReelSymbol[] =>
		context.stateGame.board.flatMap((reel) => reel.reelState.symbols.slice(1, BOARD_DIMENSIONS.y + 1));

	// Le tour est fini : les hits aussi, le plateau se remet à vivre. Effet à
	// part : il ne doit dépendre que du retour au repos.
	$effect(() => {
		if (idle) stateWinFx.calm = false;
	});

	$effect(() => {
		stateIdle.active = idle;
		if (!idle) return;

		// Horloge partagée du balancement — un seul rAF pour tout le plateau.
		let frame = 0;
		const step = (time: number) => {
			stateIdle.now = time;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);

		const showing = new Set<ReelSymbol>();
		let timer: ReturnType<typeof setTimeout>;

		const tick = () => {
			const candidates = visibleSymbols().filter(
				(symbol) =>
					(symbol.symbolState === 'static' || symbol.symbolState === 'land') &&
					// Le Super Wild est un sprite, sans rig : rien à jouer.
					symbol.rawSymbol.name !== 'SW',
			);
			for (const symbol of _.sampleSize(candidates, IDLE_SHOWCASE.perTick)) {
				showing.add(symbol);
				symbol.oncomplete = () => {
					showing.delete(symbol);
					if (symbol.symbolState === 'idleShow') symbol.symbolState = 'static';
				};
				symbol.symbolState = 'idleShow';
			}
			timer = setTimeout(tick, IDLE_SHOWCASE.intervalMs);
		};

		// Retour à la respiration : les cases figées sur `land` se remettent à vivre.
		for (const symbol of visibleSymbols()) {
			if (symbol.symbolState === 'land') symbol.symbolState = 'static';
		}
		timer = setTimeout(tick, IDLE_SHOWCASE.startDelayMs);

		return () => {
			cancelAnimationFrame(frame);
			clearTimeout(timer);
			for (const symbol of showing) {
				if (symbol.symbolState === 'idleShow') symbol.symbolState = 'static';
			}
			showing.clear();
		};
	});
</script>
