<script lang="ts">
	import { onMount } from 'svelte';
	import { Container, Graphics, Rectangle, Sprite } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';

	import { getContext } from '../game/context';
	import {
		zIndexes,
		TRANSITION_DURATION,
		BACKGROUND_ART,
		BACKGROUND_MOTION,
	} from '../game/constants';
	import { getBackgroundFrame } from '../game/utils';

	const context = getContext();

	/**
	 * Décor de la direction artistique « Bite Bloom », ANIMÉ.
	 *
	 * DEUX fonds, un par mode de jeu, en crop « cover » sur toutes les
	 * orientations — le pack ne livre pas de master debout.
	 *
	 * ── CE QUI BOUGE ─────────────────────────────────────────────────────────
	 *   Base    les nuages du haut DÉRIVENT de gauche à droite, en boucle,
	 *           DERRIÈRE les champignons et DEVANT les lunes (décor découpé en ciel /
	 *           nuages / premier plan), les lunes respirent, du pollen dérive
	 *   Bonus   des spores roses montent et se balancent, comme celles peintes
	 *
	 * Tout est à l'échelle du décor : les couches et les particules vivent dans
	 * un conteneur posé sur le cadre du fond et mis à son échelle. Le cadrage
	 * « cover » est donc strictement celui d'avant, sur tous les formats, et le
	 * personnage — qui se mesure sur ce même cadre — reste sur son sol.
	 *
	 * Décoratif uniquement : aucune de ces animations ne dépend d'un résultat.
	 * L'horloge est un `requestAnimationFrame` local, que le navigateur suspend
	 * de lui-même quand l'onglet est caché.
	 *
	 * Le passage Base ↔ Bonus reste un fondu croisé `FadeContainer`, comme dans
	 * `apps/cluster`.
	 */
	const isBonus = $derived(context.stateGame.gameType === 'freegame');

	const backgroundLayout = $derived(
		context.stateLayoutDerived.normalBackgroundLayout({ scale: 1 }),
	);

	/**
	 * Cadre du décor à l'écran. `normalBackgroundLayout` ne fournit qu'une
	 * dimension ; `getBackgroundFrame` complète l'autre au ratio de l'image —
	 * c'est le même cadre que celui sur lequel se pose le personnage.
	 */
	const frame = $derived(getBackgroundFrame({ layout: backgroundLayout, sizes: BACKGROUND_ART }));
	const scale = $derived(frame.width / BACKGROUND_ART.width);

	let now = $state(0);
	onMount(() => {
		let handle = 0;
		const step = (time: number) => {
			now = time;
			handle = requestAnimationFrame(step);
		};
		handle = requestAnimationFrame(step);
		return () => cancelAnimationFrame(handle);
	});

	const TAU = Math.PI * 2;

	/** Dérive sans couture : voir `BACKGROUND_MOTION.cloudDrift`. */
	const cloudSpan = BACKGROUND_ART.width + BACKGROUND_MOTION.cloudDrift.wrap;
	const clouds = $derived(
		BACKGROUND_MOTION.clouds.map((cloud) => {
			const travel = cloud.x + BACKGROUND_MOTION.cloudDrift.wrap + (BACKGROUND_MOTION.cloudDrift.speed * now) / 1000;
			const bob = (now / BACKGROUND_MOTION.cloudBobPeriodMs) * TAU + cloud.phase;
			const sway = cloud.sway * Math.sin((now / cloud.swayMs) * TAU + cloud.phase);
			return {
				key: cloud.key,
				x: cloud.drift ? (travel % cloudSpan) - BACKGROUND_MOTION.cloudDrift.wrap : cloud.x + sway,
				y: cloud.y + BACKGROUND_MOTION.cloudBob * Math.sin(bob),
			};
		}),
	);

	/**
	 * Particules déterministes : positions et vitesses tirées une fois d'une
	 * suite pseudo-aléatoire fixe, puis avancées par l'horloge. Elles montent,
	 * se balancent, et réapparaissent en bas une fois sorties du cadre.
	 */
	type Particle = { x: number; y: number; size: number; speed: number; sway: number; phase: number; tint: number };

	const seeded = (seed: number) => () => {
		seed = (seed * 16807) % 2147483647;
		return (seed - 1) / 2147483646;
	};

	const makeParticles = (
		count: number,
		spec: { sizeMin: number; sizeMax: number; speedMin: number; speedMax: number },
		colors: readonly number[],
		seed: number,
	): Particle[] => {
		const random = seeded(seed);
		return Array.from({ length: count }, () => ({
			x: random() * BACKGROUND_ART.width,
			y: random() * BACKGROUND_ART.height,
			size: spec.sizeMin + random() * (spec.sizeMax - spec.sizeMin),
			speed: spec.speedMin + random() * (spec.speedMax - spec.speedMin),
			sway: 10 + random() * 26,
			phase: random() * TAU,
			tint: colors[Math.floor(random() * colors.length)],
		}));
	};

	const pollen = makeParticles(
		BACKGROUND_MOTION.pollen.count,
		BACKGROUND_MOTION.pollen,
		[BACKGROUND_MOTION.pollen.color],
		11,
	);
	const spores = makeParticles(
		BACKGROUND_MOTION.spores.count,
		BACKGROUND_MOTION.spores,
		BACKGROUND_MOTION.spores.colors,
		23,
	);

	const place = (particle: Particle, seconds: number, drift: number) => {
		const height = BACKGROUND_ART.height + 40;
		const travel = (particle.y - particle.speed * seconds) % height;
		const y = travel < -20 ? travel + height : travel;
		const x =
			(((particle.x + drift * seconds + particle.sway * Math.sin(seconds * 0.6 + particle.phase)) %
				BACKGROUND_ART.width) +
				BACKGROUND_ART.width) %
			BACKGROUND_ART.width;
		const twinkle = 0.55 + 0.45 * Math.sin(seconds * 1.3 + particle.phase * 2);
		return { x, y, twinkle };
	};

	/** Halo des lunes : derrière les nuages, qui peuvent passer devant. */
	const drawMoons = (graphics: import('pixi.js').Graphics) => {
		for (const moon of BACKGROUND_MOTION.moons) {
			const glow = 0.06 + 0.05 * Math.sin((now / moon.periodMs) * TAU);
			graphics.circle(moon.x, moon.y, moon.radius * 1.18).fill({ color: 0xffffff, alpha: glow * 0.6 });
			graphics.circle(moon.x, moon.y, moon.radius * 1.38).fill({ color: 0xf7e9ff, alpha: glow * 0.35 });
		}
	};

	/** Pollen : DEVANT le relief, il flotte dans l'air du premier plan. */
	const drawPollen = (graphics: import('pixi.js').Graphics) => {
		const seconds = now / 1000;
		for (const particle of pollen) {
			const { x, y, twinkle } = place(particle, seconds, 5);
			graphics.circle(x, y, particle.size * 2.2).fill({ color: particle.tint, alpha: 0.12 * twinkle });
			graphics.circle(x, y, particle.size).fill({ color: particle.tint, alpha: 0.75 * twinkle });
		}
	};

	const drawSpores = (graphics: import('pixi.js').Graphics) => {
		const seconds = now / 1000;
		for (const particle of spores) {
			const { x, y, twinkle } = place(particle, seconds, -3);
			graphics.circle(x, y, particle.size * 2.6).fill({ color: particle.tint, alpha: 0.1 * twinkle });
			graphics.circle(x, y, particle.size * 1.5).fill({ color: particle.tint, alpha: 0.22 * twinkle });
			graphics.circle(x, y, particle.size).fill({ color: particle.tint, alpha: 0.85 });
		}
	};
</script>

<Rectangle
	{...context.stateLayoutDerived.canvasSizes()}
	backgroundColor={0x000000}
	zIndex={zIndexes.background.backdrop}
/>

<FadeContainer
	show={!isBonus}
	duration={TRANSITION_DURATION.background}
	zIndex={zIndexes.background.normal}
>
	<Container x={frame.left} y={frame.top} scale={{ x: scale, y: scale }}>
		<Sprite key="worldSky" width={BACKGROUND_ART.width} height={BACKGROUND_ART.height} />
		{#if !isBonus}
			<Graphics draw={drawMoons} />
		{/if}
		{#each clouds as cloud (cloud.key)}
			<Sprite key={cloud.key} x={cloud.x} y={cloud.y} />
		{/each}
		<Sprite key="worldFront" y={BACKGROUND_MOTION.frontTop} />
		{#if !isBonus}
			<Graphics draw={drawPollen} />
		{/if}
	</Container>
</FadeContainer>

<FadeContainer
	show={isBonus}
	duration={TRANSITION_DURATION.background}
	zIndex={zIndexes.background.bonus}
>
	<Container x={frame.left} y={frame.top} scale={{ x: scale, y: scale }}>
		<Sprite key="backgroundBonus" width={BACKGROUND_ART.width} height={BACKGROUND_ART.height} />
		{#if isBonus}
			<Graphics draw={drawSpores} />
		{/if}
	</Container>
</FadeContainer>
