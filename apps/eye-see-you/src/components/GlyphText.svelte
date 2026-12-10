<script lang="ts" module>
	import { Cache, type BitmapFont } from 'pixi.js';

	const fontOf = (family: string) => Cache.get<BitmapFont | undefined>(`${family}-bitmap`);

	/**
	 * La police livrée a-t-elle tous les caractères du texte ? Les espaces
	 * (insécables compris, que `Intl` met dans certains montants) prennent
	 * l'avance de l'espace. Sinon, l'appelant garde son rendu `Text` : il manque
	 * des glyphes à la livraison (`!`, `·`, `→`, `/`, `:`, minuscules,
	 * `¥`, `₹`…).
	 */
	export const fontCovers = (family: string, text: string) => {
		const font = fontOf(family);
		return Boolean(font) && [...text].every((char) => /\s/.test(char) || Boolean(font?.chars[char]));
	};
</script>

<script lang="ts">
	import { BitmapText, Container } from 'pixi-svelte';

	/**
	 * Texte composé avec une police bitmap livrée (`scripts/prepare-fonts.py`),
	 * par le `BitmapText` de Pixi (primitive des samples Stake), selon la règle
	 * de la notice des polices : origine des glyphes à la LIGNE DE BASE, avance
	 * `advance` (chiffres à avance fixe : le compteur ne bouge pas), espace
	 * `spaceAdvance`. Le `.fnt` déclare `lineHeight = base` : `anchor.y = 1`
	 * pose la ligne de base sur `y`.
	 *
	 *   size     hauteur du CANEVAS des glyphes, en unités du parent ;
	 *   align    point d'ancrage horizontal (0 gauche, 0,5 centre, 1 droite) ;
	 *   middle   `y` est le centre de l'encre des chiffres (mesuré sur le « 0 »
	 *            de la police), pas la ligne de base : pour centrer un nombre
	 *            dans une pastille ou un badge.
	 */
	type Props = {
		font: string;
		text: string;
		size: number;
		x?: number;
		y?: number;
		align?: number;
		middle?: boolean;
		onresize?: (sizes: { width: number; height: number }) => void;
	};

	const props: Props = $props();

	/** Écart (en part de `size`) entre la ligne de base et le centre de l'encre du « 0 ». */
	const inkCenter = $derived.by(() => {
		const font = fontOf(props.font);
		const zero = font?.chars['0'];
		if (!font || !zero?.texture) return 0;
		const base = font.lineHeight - font.baseLineOffset;
		return (base - (zero.yOffset + zero.texture.frame.height / 2)) / font.fontMetrics.fontSize;
	});
</script>

<Container x={props.x ?? 0} y={(props.y ?? 0) + (props.middle ? inkCenter * props.size : 0)}>
	<!-- `fill` blanc : la couleur est peinte dans la police (sinon teinte noire). -->
	<BitmapText
		anchor={{ x: props.align ?? 0.5, y: 1 }}
		text={props.text}
		style={{ fontFamily: props.font, fontSize: props.size, fill: 0xffffff }}
		onresize={props.onresize}
	/>
</Container>
