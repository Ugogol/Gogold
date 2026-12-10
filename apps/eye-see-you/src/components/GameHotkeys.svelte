<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { stateBet, stateConfig, stateModal, stateUi } from 'state-shared';

	import { getContext } from '../game/context';

	/**
	 * Clavier du jeu — même rôle que `EnableHotkey` du SDK (qu'il remplace dans
	 * `Game.svelte`) : il relaie les touches en events `hotKey`, que les boutons
	 * Stake et nos bandeaux écoutent.
	 *
	 * Différence (règle Engine #228) : la barre d'espace est IGNORÉE quand une
	 * fenêtre est ouverte (règles, achat, réglages…) ou le menu déplié — elle y
	 * lançait un spin derrière la fenêtre — et quand la juridiction la désactive
	 * (`disabledSpacebar`). Elle ne fait jamais défiler la page. Échap passe
	 * toujours : il ferme les fenêtres.
	 *
	 * ESPACE MAINTENUE = le SDK rejoue tant qu'il n'a pas reçu le relâchement
	 * (`EnableSpaceHold`). Un relâchement perdu relance donc des mises sans fin :
	 * il est TOUJOURS transmis, et provoqué dès qu'une fenêtre s'ouvre ou que la
	 * page perd le clavier. La répétition automatique de la touche est ignorée :
	 * un appui long sur l'écran de chargement misait en arrivant dans le jeu.
	 */
	const context = getContext();
	const PREVENT_DEFAULT_KEYS = ['Space', 'ArrowUp', 'ArrowDown'];
	const EXCLUDED_TAGS = ['input', 'textarea', 'select'];

	const spaceBlocked = () =>
		stateModal.modal !== null ||
		stateUi.menuOpen ||
		// Fenêtre « ROUND IN PROGRESS » (`ResumeBet`) : un round attend déjà.
		(!context.stateLayout.showLoadingScreen && Boolean(stateBet.betToResume?.active)) ||
		Boolean(stateConfig.jurisdiction?.disabledSpacebar);

	let spaceDown = false;
	const releaseSpace = () => {
		if (!spaceDown) return;
		spaceDown = false;
		context.eventEmitter.broadcast({ type: 'hotKey', key: 'Space', action: 'keyUp' });
	};
	$effect(() => {
		if (spaceBlocked()) untrack(releaseSpace);
	});

	const relay = (event: KeyboardEvent, action: 'keyDown' | 'keyUp') => {
		const target = event.target as HTMLElement | null;
		const key = event.key === ' ' ? 'Space' : event.key;
		if (PREVENT_DEFAULT_KEYS.includes(key)) event.preventDefault();
		if (key === 'Space' && action === 'keyUp') return releaseSpace();
		// Champs de saisie : la touche leur appartient.
		if (target && EXCLUDED_TAGS.includes(target.tagName.toLowerCase())) return;
		if (key === 'Space') {
			if (event.repeat || spaceBlocked()) return;
			spaceDown = true;
		}
		if (key) context.eventEmitter.broadcast({ type: 'hotKey', key, action });
	};

	onMount(() => {
		const down = (event: KeyboardEvent) => relay(event, 'keyDown');
		const up = (event: KeyboardEvent) => relay(event, 'keyUp');
		window.addEventListener('keydown', down);
		window.addEventListener('keyup', up);
		window.addEventListener('blur', releaseSpace);
		return () => {
			window.removeEventListener('keydown', down);
			window.removeEventListener('keyup', up);
			window.removeEventListener('blur', releaseSpace);
			releaseSpace();
		};
	});
</script>
