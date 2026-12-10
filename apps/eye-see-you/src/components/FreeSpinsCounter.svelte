<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { Container, SpineProvider, SpineSlot } from 'pixi-svelte';
	import { stateBetDerived, stateUi } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';

	import { BOARD_SIZES, FREE_SPINS_COUNTER, MODE_BANNER_PANEL, WIN_FADE_MS, WIN_FONT } from '../game/constants';
	import { stateBonus, stateBonusDerived } from '../game/stateBonus.svelte';
	import { baitMotion, grey } from '../game/stateBait.svelte';
	import BoardContainer from './BoardContainer.svelte';
	import GlyphText from './GlyphText.svelte';
	import SpineSequence from './SpineSequence.svelte';

	/**
	 * COMPTEUR DES FREE SPINS — seule information permanente du bonus : les
	 * spins restants, sur la plaque livrée `modeBanner` (celle du bandeau
	 * FACE-À-FACE, au même endroit : les deux ne coexistent jamais), à cheval
	 * sur le haut du cadre. Le plateau garde sa taille.
	 *
	 * Le reste n'est pas répété ici : le gain du bonus est dans le champ WIN de
	 * la barre, le palier dans la couleur de la scène et les crans des iris, les
	 * Wilds incrustés sur la grille.
	 *
	 * « N SPINS LEFT », puis « LAST SPIN » pendant le dernier ; à-coup du
	 * chiffre à chaque changement ; « +N FREE SPINS » quelques instants quand le
	 * total augmente (retrigger, montée de palier). Tout est lu dans l'état
	 * Stake (`stateUi.freeSpinCounter*`) ; rien n'est décidé ici.
	 */
	const visible = $derived(stateBonus.active && stateBonus.tier !== null);
	const alpha = new Tween(0, { duration: WIN_FADE_MS });
	const pulse = new Tween(1, { duration: FREE_SPINS_COUNTER.pulseMs, easing: cubicOut });
	let clip = $state({ name: 'in', at: 0 });
	let extra = $state<number | null>(null);

	$effect(() => {
		const on = visible;
		untrack(() => {
			alpha.target = on ? 1 : 0;
			if (on) clip = { name: 'in', at: performance.now() };
		});
	});

	// Free spins ajoutés : le total du compteur Stake augmente pendant le bonus.
	let lastTotal = 0;
	let flashId = 0;
	$effect(() => {
		const total = stateUi.freeSpinCounterTotal;
		const on = visible;
		untrack(() => {
			if (on && lastTotal > 0 && total > lastTotal) flash(total - lastTotal);
			lastTotal = on ? total : 0;
		});
	});
	const flash = async (added: number) => {
		const id = ++flashId;
		extra = added;
		await waitForTimeout(FREE_SPINS_COUNTER.extraMs / stateBetDerived.timeScale());
		if (id === flashId) extra = null;
	};

	const spinsLeft = $derived(stateBonusDerived.spinsLeft());
	const text = $derived(
		extra !== null
			? `+${extra} FREE SPINS`
			: spinsLeft === 0
				? 'LAST SPIN'
				: `${spinsLeft} SPIN${spinsLeft > 1 ? 'S' : ''} LEFT`,
	);
	$effect(() => {
		void text;
		untrack(() => {
			pulse.set(text === 'LAST SPIN' || extra !== null ? FREE_SPINS_COUNTER.pulseStrong : FREE_SPINS_COUNTER.pulse, {
				duration: 0,
			});
			pulse.target = 1;
		});
	});

	let width = $state(0);
	const fit = $derived(width > MODE_BANNER_PANEL.title.maxWidth ? MODE_BANNER_PANEL.title.maxWidth / width : 1);
</script>

{#if alpha.current > 0}
	<BoardContainer>
		<Container x={BOARD_SIZES.width / 2} y={MODE_BANNER_PANEL.y} alpha={alpha.current} tint={grey(baitMotion.decor.current)}>
			<SpineProvider key="modeBanner" scale={MODE_BANNER_PANEL.scale}>
				<SpineSequence entry={clip} loop="idle" timeScale={stateBetDerived.timeScale()} />
				<SpineSlot slotName="modeTitle">
					<Container scale={fit * pulse.current}>
						<GlyphText
							font={WIN_FONT}
							{text}
							size={(MODE_BANNER_PANEL.title.maxHeight * 0.8) / MODE_BANNER_PANEL.inkRatio}
							middle
							onresize={(sizes) => (width = sizes.width)}
						/>
					</Container>
				</SpineSlot>
			</SpineProvider>
		</Container>
	</BoardContainer>
{/if}
