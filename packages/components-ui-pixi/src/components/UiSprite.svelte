<script lang="ts" module>
	import { Container, Rectangle, type RectangleProps } from 'pixi-svelte';
	import type { UiSkinPart } from '../skin';

	export type Props = RectangleProps & {
		/**
		 * [DIVERGENCE GOGOLD] Pièce d'habillage — voir `skin.ts`. Sans habillage
		 * posé par le jeu, ignoré : le rectangle d'origine est dessiné.
		 */
		skin?: Omit<UiSkinPart, 'width' | 'height'>;
	};
</script>

<script lang="ts">
	import { getContextUiSkin } from '../skin';

	const { skin, ...props }: Props = $props();
	const uiSkin = getContextUiSkin();

	const skinned = $derived(skin !== undefined && uiSkin !== undefined && uiSkin.handles(skin.key));

	/** Centre de la pièce, quel que soit l'ancrage demandé par l'UI. */
	const center = $derived.by(() => {
		const anchor = props.anchor ?? 0;
		const ax = typeof anchor === 'number' ? anchor : (anchor.x ?? 0);
		const ay = typeof anchor === 'number' ? anchor : (anchor.y ?? 0);
		const width = Number(props.width ?? 0);
		const height = Number(props.height ?? 0);
		return {
			x: Number(props.x ?? 0) + (0.5 - ax) * width,
			y: Number(props.y ?? 0) + (0.5 - ay) * height,
			width,
			height,
		};
	});
</script>

{#if skinned && skin && uiSkin}
	<Container x={center.x} y={center.y}>
		{@render uiSkin.part({ ...skin, width: center.width, height: center.height })}
	</Container>
{:else}
	<Rectangle borderRadius={50} {...props} />
{/if}

<!-- ADD YOUR DESIGN -->

<!-- <script lang="ts" module>
	import { Sprite, type SpriteProps } from 'pixi-svelte';
	import type { sharedAssetsPixi } from 'constants-shared/assets';

	export type Props = SpriteProps & {
		key: keyof typeof sharedAssetsPixi;
	};
</script>

<script lang="ts">
	const props: Props = $props();
</script>

<Sprite {...props} /> -->
