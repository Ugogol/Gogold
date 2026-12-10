<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { backOut, cubicOut } from 'svelte/easing';
	import { Container, SpineProvider, SpineSlot, SpineTrack, Sprite } from 'pixi-svelte';
	import { stateBetDerived } from 'state-shared';

	import {
		BADGE_DIGITS_SIZE,
		BADGE_PLACE,
		badgeHeat,
		CELL_FX_CLIPS,
		SCATTER_TRIGGER_LIGHT,
		SPLIT_OFFSET,
		SPLIT_SCALE,
		SYMBOL_ART,
		SYMBOL_HIT_FADE_MS,
		SYMBOL_SIZE,
		SYMBOL_WIN_GLOW_ALPHA,
		SYMBOL_WIN_ZOOM,
		SYMBOL_WIN_ZOOM_MS,
		WILD_EVENT_TIME,
		WILD_GESTURES,
	} from '../game/constants';
	import { getContext } from '../game/context';
	import { powerMarks } from '../game/stateAura.svelte';
	import { stateBonus } from '../game/stateBonus.svelte';
	import type { SymbolState, RawSymbol } from '../game/types';
	import SymbolIdleSync from './SymbolIdleSync.svelte';
	import SpineSequence from './SpineSequence.svelte';
	import SpineSlotTint from './SpineSlotTint.svelte';
	import Caption from './Caption.svelte';
	import CellFx from './CellFx.svelte';
	import GlyphText, { fontCovers } from './GlyphText.svelte';

	/**
	 * Symbole livré — même contrat que le symbole d'`apps/lines` :
	 *   - `spin` : pose FIXE (sprite, master statique de la livraison) ;
	 *   - `land` : pose fixe, rend la main tout de suite ; le Scatter, lui, joue
	 *     son `land` livré (0,4 s, le plat claque) puis rend la main, comme le
	 *     Scatter d'`apps/lines` ;
	 *   - au repos (`static`, `postWinStatic`) : `idle`, respiration dérivée du
	 *     geste (`scripts/prepare-symbols.py`), calée sur l'instant où la case
	 *     s'est posée (`SymbolIdleSync`) : une instance recréée montre la même
	 *     pose. Scatter posé pendant une anticipation du book
	 *     (`reveal.anticipation` → `reelState.anticipating` du SDK) : boucle
	 *     `anticipation` livrée, jamais sinon ;
	 *   - `win` : le geste livré joue UNE fois sur la piste 1, par-dessus le
	 *     repos (montée SYMBOL_HIT_FADE_MS), accéléré en turbo comme dans
	 *     `apps/lines` ; sa fin appelle `oncomplete`, que le plateau attend pour
	 *     enchaîner le gain suivant. Scatter : `trigger` (le livre s'ouvre, sa
	 *     lumière `triggerLight` dans la couleur d'un cran allumé de l'œil).
	 *     Mise en avant : zoom SYMBOL_WIN_ZOOM avec léger dépassement, lueur de
	 *     sa silhouette derrière lui (additive) ; le plateau assombrit les autres
	 *     symboles (`Board.svelte`) ;
	 *   - `winQuiet` : même mise en avant, SANS geste ni `oncomplete` — cases
	 *     gagnantes au-delà des WIN_GESTURE_MAX de plus forte valeur ; le plateau
	 *     les rend au repos avec les autres.
	 * Taille : `SYMBOL_ART[…].scale` (lows plus petits que les highs).
	 *
	 * Wild Médaillon (DA v2) : ses gestes (`spawn`, `incrust`, `revive`,
	 * `release`, `WILD_GESTURES`) partent de `rawSymbol.fx.wild`, posé par les
	 * handlers ; ensuite `idle`, ou `idleIncrust` s'il est incrusté. Badge du
	 * multiplicateur (`cellFx` `multiplierBadge`, chiffres `badgeDigits` de sa
	 * chaleur) accroché à son os `multiplierSlot` : posé à `wildSeated`, mis à
	 * jour à `reviveBadge`, masqué à `releaseBadge` ; la case est vide après
	 * `releaseDone` (le Wild a cédé sa place).
	 * Pouvoirs : effets `cellFx` par-dessus le symbole, à l'échelle de la case
	 * (`scission`, `seal`, `chevron` : `CellFx.svelte`). Case scindée : le
	 * symbole est dessiné DEUX fois (il compte double), les copies s'écartent
	 * pendant le `cut` de la couture, qui reste entre elles ; au gain, les deux
	 * jouent leur geste (une seule rend la main au plateau). Wild scindé : deux
	 * Wilds et UN badge partagé, posé entre eux à la taille d'une case entière —
	 * le Math compte deux occurrences « même code, même multiplicateur »
	 * (`esy_ways.py`), et deux badges réduits seraient illisibles.
	 */
	type Props = {
		x?: number;
		y?: number;
		state: SymbolState;
		rawSymbol: RawSymbol;
		/** Instant de la pose de la case (ms, `performance.now`). */
		landedAt: number;
		oncomplete?: () => void;
		loop?: boolean;
	};

	const props: Props = $props();
	const context = getContext();

	const art = $derived(SYMBOL_ART[props.rawSymbol.name]);
	const size = $derived(SYMBOL_SIZE * art.scale);
	const isWild = $derived(props.rawSymbol.name === 'W');
	const isScatter = $derived(props.rawSymbol.name === 'S');
	const gesture = $derived(props.state === 'win');
	const winning = $derived(gesture || props.state === 'winQuiet');
	const landing = $derived(isScatter && props.state === 'land');
	/**
	 * Un Wild incrusté se pose déjà animé : relève sans saut des Wilds fixes de
	 * la rotation (`PinnedWilds`), même en `land` (une image).
	 */
	const spineOnLand = $derived(isScatter || (isWild && Boolean(props.rawSymbol.incrust)));
	const animated = $derived(
		(spineOnLand && props.state === 'land') || ['static', 'postWinStatic', 'win', 'winQuiet'].includes(props.state),
	);
	const fx = $derived(props.rawSymbol.fx);
	const timeScale = $derived(stateBetDerived.timeScale());

	// --- Scission : deux copies, écartées pendant le `cut` -----------------------
	const halves = $derived(props.rawSymbol.split ? [-1, 1] : [0]);
	const halfScale = $derived(props.rawSymbol.split ? SPLIT_SCALE : 1);
	/** Écart des copies : 0 (symbole entier) → 1 (séparées), suit la coupe. */
	const splitApart = new Tween(0, { easing: cubicOut });
	$effect(() => {
		const split = props.rawSymbol.split;
		const at = fx?.split;
		if (!split) {
			splitApart.set(0, { duration: 0 });
			return;
		}
		const cut = (CELL_FX_CLIPS.scission.duration * 1000) / timeScale;
		const elapsed = at === undefined ? cut : performance.now() - at;
		if (elapsed >= cut) splitApart.set(1, { duration: 0 });
		else splitApart.set(1, { duration: cut - elapsed });
	});
	const apart = $derived(splitApart.current);

	// --- Scatter ---------------------------------------------------------------
	const anticipating = $derived(
		isScatter && !landing && context.stateGame.board.some((reel) => reel.reelState.anticipating),
	);
	const triggerLight = $derived(
		stateBonus.tier === 'eclipse'
			? SCATTER_TRIGGER_LIGHT.eclipse
			: stateBonus.active
				? SCATTER_TRIGGER_LIGHT.bonus
				: SCATTER_TRIGGER_LIGHT.base,
	);

	// --- Wild : geste, boucle, badge -------------------------------------------
	const wild = $derived(isWild ? fx?.wild : undefined);
	const wildEntry = $derived(
		wild ? { name: wild.kind, at: wild.at, mix: WILD_GESTURES[wild.kind].mix } : undefined,
	);
	const wildLoop = $derived(
		wild ? WILD_GESTURES[wild.kind].next : props.rawSymbol.incrust ? 'idleIncrust' : 'idle',
	);
	/**
	 * Boucle calée sur la fin du geste (elle en part), sinon sur la pose de la
	 * case. `idleIncrust` : sur l'horloge commune (0), la même pour le Wild du
	 * plateau et le Wild fixe de la rotation (`PinnedWilds`), qui se relaient.
	 */
	const loopSince = $derived(
		wildLoop === 'idleIncrust'
			? 0
			: wild
				? wild.at + (WILD_GESTURES[wild.kind].duration * 1000) / timeScale
				: props.landedAt,
	);

	/** Événements livrés déjà reçus par cette instance, pour le geste en cours. */
	let heard = $state<{ at: number; names: string[] }>({ at: -1, names: [] });
	const onWildEvent = (name: string) => {
		if (!wild || !(name in WILD_EVENT_TIME)) return;
		const names = heard.at === wild.at ? heard.names : [];
		if (!names.includes(name)) heard = { at: wild.at, names: [...names, name] };
	};
	/** Un événement du geste est passé : entendu, ou son instant est dépassé (instance recréée). */
	const passed = (name: keyof typeof WILD_EVENT_TIME) => {
		if (!wild) return true;
		if (heard.at === wild.at && heard.names.includes(name)) return true;
		return ((performance.now() - wild.at) / 1000) * timeScale >= WILD_EVENT_TIME[name];
	};
	/** Instant (ms) d'un événement du geste : départ de la pose du badge. */
	const eventAt = (name: keyof typeof WILD_EVENT_TIME) =>
		wild ? wild.at + (WILD_EVENT_TIME[name] * 1000) / timeScale : undefined;

	const badge = $derived.by(() => {
		void heard;
		const multiplier = props.rawSymbol.multiplier;
		if (!isWild || !multiplier) return null;
		if (!wild || wild.kind === 'incrust') return { value: multiplier, at: undefined };
		if (wild.kind === 'spawn') return passed('wildSeated') ? { value: multiplier, at: eventAt('wildSeated') } : null;
		if (wild.kind === 'revive') {
			return passed('reviveBadge')
				? { value: multiplier, at: eventAt('reviveBadge') }
				: { value: wild.from ?? multiplier, at: undefined };
		}
		return passed('releaseBadge') ? null : { value: multiplier, at: undefined };
	});
	const badgeText = $derived(badge ? `×${badge.value}` : '');
	const badgeFont = $derived(badge ? `badgeDigits${badgeHeat(badge.value)}` : '');
	/** Le Wild a cédé sa place (`release` jusqu'à `releaseDone`) : la case est vide. */
	const gone = $derived.by(() => {
		void heard;
		return wild?.kind === 'release' && passed('releaseDone');
	});

	const hitAlpha = new Tween(0, { duration: SYMBOL_HIT_FADE_MS });
	const winScale = new Tween(1, { duration: SYMBOL_WIN_ZOOM_MS, easing: backOut });
	const glowAlpha = new Tween(0, { duration: SYMBOL_WIN_ZOOM_MS });
	$effect(() => {
		hitAlpha.target = gesture ? 1 : 0;
		winScale.target = winning ? SYMBOL_WIN_ZOOM : 1;
		glowAlpha.target = winning ? SYMBOL_WIN_GLOW_ALPHA : 0;
	});

	$effect(() => {
		if (props.state === 'land' && !landing) props.oncomplete?.();
	});
</script>

<!-- Badge du multiplicateur : agrandi (`BADGE_PLACE`), c'est le chiffre le plus important du plateau. -->
{#snippet badgeView(value: number, at: number | undefined)}
	<Container y={BADGE_PLACE.y} scale={BADGE_PLACE.scale}>
		<CellFx skin="multiplierBadge" heat={badgeHeat(value)} {at}>
			<SpineSlot slotName="badge">
				{#if fontCovers(badgeFont, badgeText)}
					<GlyphText font={badgeFont} text={badgeText} size={BADGE_DIGITS_SIZE} middle />
				{:else}
					<Caption text={badgeText} size={84} />
				{/if}
			</SpineSlot>
		</CellFx>
	</Container>
{/snippet}

<Container x={props.x} y={props.y} scale={winScale.current}>
	<!-- Sens de lecture de Contrechamp : DERRIÈRE le symbole, jamais devant lui. -->
	{#if fx?.chevron !== undefined}
		<Container alpha={powerMarks.alpha.current}>
			<CellFx skin="chevron" at={fx.chevron} height={SYMBOL_SIZE} />
		</Container>
	{/if}

	{#if !gone}
		<!-- Scission : deux copies du symbole, qui s'écartent pendant la coupe. -->
		{#each halves as half, index (half)}
			<Container x={half * SYMBOL_SIZE * SPLIT_OFFSET * apart} scale={1 + (halfScale - 1) * apart}>
				<!-- Toujours monté : un enfant monté plus tard passerait DEVANT le symbole. -->
				<Sprite
					key={art.glow}
					anchor={0.5}
					width={size * 1.5}
					height={size * 1.5}
					alpha={glowAlpha.current}
					visible={glowAlpha.current > 0}
					blendMode="add"
				/>
				{#if animated}
					<SpineProvider key={art.spine} height={size}>
						{#if isWild}
							<SpineSequence entry={wildEntry} loop={wildLoop} {timeScale} onevent={onWildEvent} />
							{#if wildLoop}
								<SymbolIdleSync animation={wildLoop} since={loopSince} />
							{/if}
						{:else if landing}
							<SpineTrack
								trackIndex={0}
								animationName="land"
								{timeScale}
								listener={index === 0 ? { complete: () => props.oncomplete?.() } : undefined}
							/>
						{:else if anticipating}
							<SpineTrack trackIndex={0} animationName="anticipation" loop />
						{:else}
							<SpineTrack trackIndex={0} animationName="idle" loop />
							<SymbolIdleSync animation="idle" since={props.landedAt} />
						{/if}
						{#if gesture}
							<SpineTrack
								trackIndex={1}
								animationName={art.hit}
								alpha={hitAlpha.current}
								{timeScale}
								listener={index === 0 ? { complete: () => props.oncomplete?.() } : undefined}
							/>
						{/if}
						{#if isScatter}
							<SpineSlotTint slotName="triggerLight" rgb={triggerLight} />
						{/if}
						{#if badge && !props.rawSymbol.split}
							<!-- Sur l'os `multiplierSlot` du Wild (slot vide ajouté par
							     `prepare-symbols.py`), même repère de 1024 unités. -->
							<SpineSlot slotName="multiplierSlot">
								{@render badgeView(badge.value, badge.at)}
							</SpineSlot>
						{/if}
					</SpineProvider>
				{:else}
					<Sprite key={art.still} anchor={0.5} width={size} height={size} />
				{/if}
			</Container>
		{/each}
	{/if}

	<!-- Pouvoirs : effets de case livrés (`cellFx`), à l'échelle de la case. -->
	{#if props.rawSymbol.split}
		<CellFx skin="scission" at={fx?.split} height={SYMBOL_SIZE} />
		{#if badge && animated}
			<Container y={(SYMBOL_SIZE * BADGE_PLACE.boneY) / 1024} scale={SYMBOL_SIZE / 1024}>
				{@render badgeView(badge.value, badge.at)}
			</Container>
		{/if}
	{/if}
	{#if props.rawSymbol.marked}
		<Container alpha={powerMarks.alpha.current}>
			<CellFx skin="seal" at={fx?.seal} height={SYMBOL_SIZE} />
		</Container>
	{/if}
</Container>
