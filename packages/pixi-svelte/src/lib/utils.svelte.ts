
import type { PixiPoint, Sizes } from './types';

export const REM = 16;
export const MIN_CLICKABLE_SIZE = 3 * REM; // 44 x 44 is minimum clickable size

export const getPointValues = ({
	point,
	defaultValue,
}: {
	point: PixiPoint;
	defaultValue: number;
}) => {
	const finalDefaultValue = defaultValue === undefined ? 0 : defaultValue;
	if (typeof point === 'number') return [point, point];
	return [point?.x || finalDefaultValue, point?.y || finalDefaultValue];
};

export const anchorToPivot = ({ anchor, sizes }: { anchor: PixiPoint; sizes: Sizes }) => {
	const { width, height } = sizes;
	const [anchorX, anchorY] = getPointValues({ point: anchor, defaultValue: 0 });
	return { x: width * anchorX, y: height * anchorY };
};

/**
 * Detects if WebGL is enabled.
 * Inspired from http://www.browserleaks.com/webgl#howto-detect-webgl
 *
 * @return { number } -1 for not Supported,
 *										0 for disabled
 *										1 for enabled
 */
export function detectWebGL() {
	// Check for the WebGL rendering context
	if (window && !!window.WebGLRenderingContext) {
		let canvas = document.createElement('canvas'),
			names = ['webgl', 'experimental-webgl', 'moz-webgl', 'webkit-3d'],
			context = false;

		for (const i in names) {
			try {
				// @ts-ignore
				context = canvas.getContext(names[i]);
				// @ts-ignore
				if (context && typeof context.getParameter === 'function') {
					// WebGL is enabled.
					return 1;
				}
			} catch (e) {}
		}

		// WebGL is supported, but disabled.
		return 0;
	}

	// WebGL not supported.
	return -1;
}

/**
 * [DIVERGENCE GOGOLD] Attend la police de l'UI (`proxima-nova`) telle que la
 * page l'a DÉCLARÉE (`@font-face` ou `FontFace`), au lieu de la télécharger
 * depuis Typekit (`use.typekit.net`, kit `aba0ebl`) : un build Stake doit être
 * autonome, sans ressource externe. L'app choisit la source de la police ;
 * `apps/lines` garde la feuille Typekit de son `app.html`.
 *
 * Seules les graisses utilisées par l'UI sont demandées, sur un texte latin :
 * avec `unicode-range`, seul l'alphabet utile est téléchargé. Plafonné à 3 s :
 * une police absente ne bloque jamais le démarrage (repli système).
 */
export const preloadFont = async () => {
	if (typeof document === 'undefined' || !('fonts' in document)) return;
	const weights = ['400', '600', '700', '900'];
	const loading = Promise.all(
		weights.map((weight) => document.fonts.load(`${weight} 16px proxima-nova`, 'Aa0')),
	).catch((error) => console.error('Font preload failed', error));
	await Promise.race([loading, new Promise((resolve) => setTimeout(resolve, 3000))]);
};

export function propsSyncEffect<TProps extends object, TTarget>({
	props,
	target,
	ignore,
}: {
	props: TProps;
	target?: TTarget | (() => TTarget);
	ignore?: (keyof TProps)[];
}) {
	$effect(() => {
		// The whole thing is wrapped inside an $effect
		// and because of ”props[key]“，it will react with every single props updated.
		let targetInstance = target instanceof Function ? target() : target;
		if (targetInstance) {
			(Object.keys(props) as (keyof TProps)[])
				.filter((key) => (ignore ? !ignore.includes(key) : true))
				.forEach((key) => {
					if (props[key] !== undefined) {
						// @ts-ignore
						targetInstance[key] = props[key];
					}
				});
		}
	});
}
