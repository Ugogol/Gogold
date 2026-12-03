<script lang="ts">
	import { onMount } from 'svelte';
	import { stateConfig, stateModal, stateUi } from 'state-shared';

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
	 */
	const context = getContext();
	const PREVENT_DEFAULT_KEYS = ['Space', 'ArrowUp', 'ArrowDown'];
	const EXCLUDED_TAGS = ['input', 'textarea', 'select'];

	const spaceBlocked = () =>
		stateModal.modal !== null || stateUi.menuOpen || Boolean(stateConfig.jurisdiction?.disabledSpacebar);

	const relay = (event: KeyboardEvent, action: 'keyDown' | 'keyUp') => {
		const target = event.target as HTMLElement | null;
		const key = event.key === ' ' ? 'Space' : event.key;
		if (PREVENT_DEFAULT_KEYS.includes(key)) event.preventDefault();
		// Champs de saisie : la touche leur appartient.
		if (target && EXCLUDED_TAGS.includes(target.tagName.toLowerCase())) return;
		if (key === 'Space' && spaceBlocked()) return;
		if (key) context.eventEmitter.broadcast({ type: 'hotKey', key, action });
	};

	onMount(() => {
		const down = (event: KeyboardEvent) => relay(event, 'keyDown');
		const up = (event: KeyboardEvent) => relay(event, 'keyUp');
		window.addEventListener('keydown', down);
		window.addEventListener('keyup', up);
		return () => {
			window.removeEventListener('keydown', down);
			window.removeEventListener('keyup', up);
		};
	});
</script>
