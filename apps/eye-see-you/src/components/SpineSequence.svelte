<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { getContextSpine } from 'pixi-svelte';

	/**
	 * Piste 0 du `SpineProvider` parent : une ENTRÉE jouée une fois depuis
	 * l'instant `entry.at` (`performance.now()`), puis une BOUCLE. Même pattern
	 * que `SymbolIdleSync` : lit le squelette par `getContextSpine()`, agit
	 * dessus, ne rend rien.
	 *
	 * Le plateau RECRÉE un symbole qui passe dans son contexte animé (gain,
	 * `SymbolWrap`) : l'instance neuve reprend l'entrée au temps écoulé, ou
	 * passe directement à la boucle (sans boucle : dernière image de l'entrée,
	 * tenue). Les événements livrés déjà passés sont rejoués au premier
	 * `update` de Spine (`trackLast` part de −1) : `onevent` doit être
	 * idempotent.
	 *
	 *   skin         skin à poser (une instance par skin : jamais changée ensuite) ;
	 *   attachments  pièces à poser sur des slots (chaleur du badge `cellFx`),
	 *                avant l'entrée ;
	 *   entry.end    fin de lecture (`animationEnd`) : `land` du badge s'arrête
	 *                à 0,35 s dans un clip global de 0,5 s (notice `cellFx`) ;
	 *   entry.mix    fondu depuis la pose en cours (notice du Wild) ;
	 *   timeScale    rythme du turbo (`stateBetDerived.timeScale()`), entrée seule.
	 */
	type Props = {
		skin?: string;
		attachments?: Record<string, string>;
		entry?: { name: string; at: number; end?: number; mix?: number };
		loop: string | null;
		timeScale?: number;
		/** Événement livré du clip ; `spine` pour agir dessus (`tierSwitch` → skin). */
		onevent?: (name: string, spine: ReturnType<typeof getContextSpine>) => void;
	};

	const props: Props = $props();
	const spine = getContextSpine();

	if (props.skin) spine.skeleton.setSkinByName(props.skin);

	const listener: Parameters<typeof spine.state.addListener>[0] = {
		event: (_entry, event) => props.onevent?.(event.data.name, spine),
	};
	spine.state.addListener(listener);
	onDestroy(() => spine.state.removeListener(listener));

	$effect(() => {
		const { entry, loop, attachments } = props;
		const name = entry?.name;
		const at = entry?.at;
		untrack(() => {
			Object.entries(attachments ?? {}).forEach(([slot, attachment]) =>
				spine.skeleton.setAttachment(slot, attachment),
			);
			const timeScale = props.timeScale ?? 1;
			const clip = name ? spine.skeleton.data.findAnimation(name) : null;
			const length = entry?.end ?? clip?.duration ?? 0;
			const elapsed = at === undefined ? Infinity : ((performance.now() - at) / 1000) * timeScale;
			if (name && clip && elapsed < length) {
				const track = spine.state.setAnimation(0, name, false);
				track.timeScale = timeScale;
				if (entry?.end !== undefined) track.animationEnd = entry.end;
				if (elapsed > 0) track.trackTime = elapsed;
				track.mixDuration = entry?.mix ?? 0;
				// Même fondu vers la boucle : elle peut reprendre ailleurs qu'au début (horloge commune).
				if (loop) spine.state.addAnimation(0, loop, true, 0).mixDuration = entry?.mix ?? 0;
			} else if (loop) {
				spine.state.setAnimation(0, loop, true);
			} else if (name && clip) {
				const track = spine.state.setAnimation(0, name, false);
				track.trackTime = length;
			}
		});
	});
</script>
