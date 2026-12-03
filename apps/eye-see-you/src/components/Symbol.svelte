<script lang="ts">
	import { Container, Graphics, Text } from 'pixi-svelte';

	import { SYMBOL_SIZE, SYMBOL_WIN_MS } from '../game/constants';
	import type { SymbolState, RawSymbol } from '../game/types';

	/**
	 * SYMBOLE PROVISOIRE — une carte de couleur et son code, tant que la DA du jeu
	 * n'est pas livrée (`docs/NEW_GAME.md` §2 : formes simples, jamais d'assets
	 * d'un autre jeu). Même contrat que le symbole d'`apps/lines` :
	 *   - `land` rend la main tout de suite (le symbole repasse en `static`) ;
	 *   - `win` s'allume SYMBOL_WIN_MS puis appelle `oncomplete`, que le plateau
	 *     attend pour enchaîner la voie suivante.
	 */
	type Props = {
		x?: number;
		y?: number;
		state: SymbolState;
		rawSymbol: RawSymbol;
		oncomplete?: () => void;
		loop?: boolean;
	};

	const props: Props = $props();

	const COLORS: Record<string, number> = {
		H1: 0xf2b134,
		H2: 0xe8893a,
		H3: 0xd96a4a,
		H4: 0xc0566b,
		L1: 0x3fb8a8,
		L2: 0x3a95c4,
		L3: 0x5a74c9,
		L4: 0x7b67c2,
		S: 0x8a3fd1,
		W: 0xff6a4d,
	};

	const card = SYMBOL_SIZE * 0.86;
	const color = $derived(COLORS[props.rawSymbol.name] ?? 0x888888);
	const winning = $derived(props.state === 'win');

	$effect(() => {
		if (props.state === 'land') {
			props.oncomplete?.();
			return;
		}
		if (props.state !== 'win') return;
		const timer = setTimeout(() => props.oncomplete?.(), SYMBOL_WIN_MS);
		return () => clearTimeout(timer);
	});
</script>

<Container x={props.x} y={props.y} scale={winning ? 1.08 : 1}>
	<Graphics
		draw={(g) => {
			g.clear();
			g.roundRect(-card / 2, -card / 2, card, card, 16).fill({ color: 0x120a1c, alpha: 0.82 });
			g.roundRect(-card / 2, -card / 2, card, card, 16).stroke({
				color: winning ? 0xffffff : color,
				width: winning ? 5 : 3,
			});
			g.circle(0, -card * 0.12, card * 0.26).fill({ color, alpha: winning ? 1 : 0.85 });
		}}
	/>
	<Text
		anchor={0.5}
		y={card * 0.3}
		text={props.rawSymbol.multiplier ? `${props.rawSymbol.name} ×${props.rawSymbol.multiplier}` : props.rawSymbol.name}
		style={{ fontFamily: 'Arial', fontSize: 24, fontWeight: '800', fill: 0xffffff }}
	/>
</Container>
