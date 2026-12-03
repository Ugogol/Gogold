<script lang="ts">
	import { Container, Graphics, Text } from 'pixi-svelte';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';
	import { stateModal } from 'state-shared';

	import { getContext } from '../game/context';

	/**
	 * ÉCRAN DE CHARGEMENT PROVISOIRE — même cycle que celui d'`apps/lines` :
	 * progression, puis « appuyer pour jouer » (l'appui autorise l'audio dans le
	 * navigateur), puis le jeu. Titre et barre dessinés en attendant la DA.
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

	const leave = () => {
		if (!context.stateApp.loaded || stateModal.modal?.name === 'error') return;
		props.onloaded();
	};
</script>

<MainContainer>
	<Container x={main.width * 0.5} y={main.height * 0.42}>
		<Text
			anchor={0.5}
			text="EYE SEE YOU"
			style={{ fontFamily: 'Arial', fontSize: 72, fontWeight: '900', fill: 0xffe6b0, letterSpacing: 6 }}
		/>
		<Graphics
			y={110}
			draw={(g) => {
				g.clear();
				g.roundRect(-BAR.width / 2, -BAR.height / 2, BAR.width, BAR.height, 7).fill({ color: 0xffffff, alpha: 0.15 });
				g.roundRect(-BAR.width / 2, -BAR.height / 2, BAR.width * (loaded ? 1 : progress), BAR.height, 7).fill({
					color: 0xe9c27a,
				});
			}}
		/>
		{#if loaded}
			<Text
				anchor={0.5}
				y={180}
				text="PRESS TO PLAY"
				style={{ fontFamily: 'Arial', fontSize: 30, fontWeight: '800', fill: 0xffffff }}
			/>
		{/if}
	</Container>
</MainContainer>

<OnPressFullScreen onpress={leave} />
<OnHotkey hotkey="Space" onpress={leave} />
