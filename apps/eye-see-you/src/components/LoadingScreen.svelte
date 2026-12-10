<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { Container, Graphics, Sprite } from 'pixi-svelte';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { stateModal } from 'state-shared';
	import { waitForTimeout } from 'utils-shared/wait';

	import { getContext } from '../game/context';
	import { stateScene } from '../game/stateScene.svelte';
	import Caption from './Caption.svelte';

	/**
	 * ÉCRAN DE CHARGEMENT — même cycle que celui d'`apps/lines` : logo livré
	 * (`logo`, chargé avant l'écran) devant la scène, progression des assets
	 * différés (panneaux), puis « appuyer pour jouer » (l'appui autorise l'audio
	 * dans le navigateur), puis le jeu.
	 *
	 * Connexion impossible (règle Engine #274) : l'erreur du SDK reste affichée
	 * et l'appui ne lance pas un jeu sans session.
	 */
	type Props = { onloaded: () => void };
	const props: Props = $props();
	const context = getContext();

	const main = $derived(context.stateLayoutDerived.mainLayout());
	const loaded = $derived(context.stateApp.loaded);
	const progress = $derived(Math.min(1, (context.stateApp.loadingProgress ?? 0) / 100));
	const BAR = { width: 420, height: 14 };
	/** Logo livré, 720 × 537 (`scripts/prepare-logo.py`). */
	const LOGO_RATIO = 537 / 720;
	const logoWidth = $derived(Math.min(560, main.width * 0.8));

	/** À l'appui, les yeux s'écarquillent pendant que le logo s'efface. */
	const LEAVE_MS = 420;
	const alpha = new Tween(1, { duration: LEAVE_MS });
	let leaving = false;
	const leave = async () => {
		if (leaving || !context.stateApp.loaded || stateModal.modal?.name === 'error') return;
		leaving = true;
		stateScene.controller?.react('widen');
		alpha.target = 0;
		await waitForTimeout(LEAVE_MS);
		props.onloaded();
	};

	// « PRESS TO PLAY » respire : l'écran n'a plus rien à charger, il attend.
	const breath = new Tween(1, { duration: 900 });
	$effect(() => {
		if (!loaded) return;
		const timer = setInterval(() => (breath.target = breath.target === 1 ? 0.55 : 1), 900);
		return () => clearInterval(timer);
	});
</script>

<MainContainer>
	<Container x={main.width * 0.5} y={main.height * 0.5} alpha={alpha.current}>
		<Sprite key="logo" anchor={0.5} y={-110} width={logoWidth} height={logoWidth * LOGO_RATIO} />
		<Graphics
			y={150}
			draw={(g) => {
				g.clear();
				g.roundRect(-BAR.width / 2, -BAR.height / 2, BAR.width, BAR.height, 7).fill({ color: 0xffffff, alpha: 0.15 });
				g.roundRect(-BAR.width / 2, -BAR.height / 2, BAR.width * (loaded ? 1 : progress), BAR.height, 7).fill({
					color: 0xe9c27a,
				});
			}}
		/>
		{#if loaded}
			<Caption y={208} text="PRESS TO PLAY" size={32} spacing={3} alpha={breath.current} />
		{/if}
	</Container>
</MainContainer>

<OnPressFullScreen onpress={leave} />
<OnHotkey hotkey="Space" onpress={leave} />
