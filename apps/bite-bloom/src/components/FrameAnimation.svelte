<script lang="ts">
	import { onMount } from 'svelte';
	import { Container, Sprite } from 'pixi-svelte';

	/**
	 * Lecture d'une animation IMAGE PAR IMAGE, FLUIDE quel que soit l'écran.
	 *
	 * L'`AnimatedSprite` de Pixi affiche l'image courante telle quelle : une
	 * animation à 24 i/s sur un écran à 60 Hz tient ses images 2 puis 3
	 * rafraîchissements, en alternance — une cadence irrégulière qui se voit
	 * comme une saccade, d'autant plus sur 120 / 144 Hz.
	 *
	 * Ici, la position est continue (temps × cadence) : l'image courante est
	 * dessinée opaque, et la SUIVANTE par-dessus avec une opacité égale à la
	 * fraction écoulée. Deux images voisines d'une animation à 24 i/s diffèrent
	 * à peine : le fondu donne un mouvement continu, sans flou visible. La
	 * courante reste à 1 : l'intérieur du personnage ne devient jamais
	 * transparent pendant le fondu.
	 *
	 * Purement décoratif ; l'horloge est un `requestAnimationFrame` local, que le
	 * navigateur suspend quand l'onglet est caché.
	 */
	type Props = {
		/** Clés d'assets des images, dans l'ordre. */
		frames: readonly string[];
		fps: number;
		loop: boolean;
		anchor: { x: number; y: number };
		x: number;
		y: number;
		scale: number;
		zIndex?: number;
		/** Multiplicateur de vitesse (1 = cadence nominale). */
		speed?: number;
		/** Fin d'un clip non bouclé, une seule fois. */
		oncomplete?: () => void;
	};
	const props: Props = $props();

	let position = $state(0);

	onMount(() => {
		let frame = 0;
		let last = performance.now();
		let completed = false;
		const step = (time: number) => {
			// Écart borné : un onglet revenu au premier plan ne saute pas tout le clip.
			// Plancher à 0 : le premier horodatage de `requestAnimationFrame` précède
			// le `performance.now()` du montage — un écart négatif faisait reculer
			// l'animation hors de ses images.
			const delta = Math.max(0, Math.min(100, time - last));
			last = time;
			const count = props.frames.length;
			let next = position + (delta / 1000) * props.fps * (props.speed ?? 1);
			if (props.loop) next = ((next % count) + count) % count;
			else if (next >= count - 1) {
				next = count - 1;
				if (!completed) {
					completed = true;
					props.oncomplete?.();
				}
			}
			position = next;
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});

	const index = $derived(Math.floor(position));
	const blend = $derived(position - index);
	const nextIndex = $derived(props.loop ? (index + 1) % props.frames.length : Math.min(index + 1, props.frames.length - 1));
</script>

<Container x={props.x} y={props.y} scale={props.scale} zIndex={props.zIndex}>
	<Sprite key={props.frames[index]} anchor={props.anchor} />
	{#if blend > 0.01 && nextIndex !== index}
		<Sprite key={props.frames[nextIndex]} anchor={props.anchor} alpha={blend} />
	{/if}
</Container>
