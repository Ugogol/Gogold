/**
 * Icônes de la barre, tracés d'origine de `hud.html` (kit « control-bar »).
 * `stroke` : tracés au trait ; `fill` : tracés pleins ; `alphas` : opacité par
 * tracé au trait (chevrons du Turbo). `box` : taille du viewBox (24 par défaut).
 */
export type Icon = {
	stroke?: string[];
	fill?: string[];
	strokeWidth?: number;
	alphas?: number[];
	box?: number;
	/** Texte plein centré (le « A » de l'Auto) — `Graphics.svg()` ignore `<text>` : la pièce l'écrit. */
	text?: { x: number; y: number; size: number; value: string };
};

/** Engrenage au trait (8 dents), même épaisseur que les icônes du kit. */
const gear = () => {
	const point = (deg: number, r: number) => {
		const a = (deg * Math.PI) / 180;
		return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
	};
	const teeth = Array.from({ length: 8 }, (_, i) => {
		const a = i * 45;
		return [point(a - 17, 6.9), point(a - 9, 9.4), point(a + 9, 9.4), point(a + 17, 6.9)].join(' L');
	});
	return `M${teeth.join(' L')} Z`;
};

const SPEAKER = 'M3.5 9h4l5-4.2v14.4l-5-4.2h-4z';

export const ICONS: Record<string, Icon> = {
	increase: { stroke: ['M12 6v12M6 12h12'], strokeWidth: 3.4 },
	decrease: { stroke: ['M6 12h12'], strokeWidth: 3.4 },
	/** Trois chevrons d'opacité croissante (vitesse). */
	turbo: { stroke: ['M3.5 6l6 6-6 6', 'M9 6l6 6-6 6', 'M14.5 6l6 6-6 6'], alphas: [0.3, 0.62, 1], strokeWidth: 2.7 },
	soundOn: { fill: [SPEAKER], stroke: ['M16 9a4.2 4.2 0 0 1 0 6M18.6 6.3a8 8 0 0 1 0 11.4'] },
	soundOff: { fill: [SPEAKER], stroke: ['M16.2 9.2l5 5.6M21.2 9.2l-5 5.6'] },
	menu: { stroke: ['M5 7h14M5 12h14M5 17h14'] },
	menuExit: { stroke: ['M6.5 6.5l11 11M17.5 6.5l-11 11'] },
	/** Réglages (barre debout) : ouvre Turbo, son, infos. */
	gear: { stroke: [gear(), 'M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0'], strokeWidth: 2.2 },
	/** Règles du jeu (`ButtonGameRules`). */
	info: { stroke: ['M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18', 'M12 11v5.5', 'M12 7.5v.2'], strokeWidth: 2.2 },
	/** Table des gains (`ButtonPayTable`). */
	payTable: { stroke: ['M4 5h16v14H4z', 'M4 10h16', 'M10 10v9'], strokeWidth: 2.2 },
	/** Réglages du son (`ButtonSettings`). */
	settings: {
		stroke: ['M4 7h5M15 7h5M4 17h9M19 17h1', 'M14 7a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0', 'M18 17a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0'],
		strokeWidth: 2.2,
	},
	fullscreen: { stroke: ['M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'], strokeWidth: 2.2 },
	fullscreenExit: { stroke: ['M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5'], strokeWidth: 2.2 },
	/** Flèche circulaire autour d'un A. */
	autoSpin: {
		stroke: ['M6.6 18.43A8.4 8.4 0 1 1 19.12 16.45'],
		fill: ['M22.27 17.5L16.78 20.2L16.8 14.08z'],
		strokeWidth: 2.1,
		text: { x: 12, y: 12.2, size: 8, value: 'A' },
	},
	/** Spin : deux flèches circulaires (viewBox 48). */
	spin: {
		box: 48,
		stroke: ['M11.44 20.64A13 13 0 0 1 34.65 16.54', 'M36.56 27.36A13 13 0 0 1 13.35 31.46'],
		fill: ['M38.87 11.76L39.52 23.51L28.71 18.87z', 'M9.13 36.24L8.48 24.49L19.29 29.13z'],
		strokeWidth: 4.4,
	},
	/** Chevron du montant de la mise (viewBox 12). */
	caret: { box: 12, stroke: ['M3 4.5l3 3 3-3'], strokeWidth: 2 },
};

/** SVG complet d'une icône, à la couleur donnée — pour `Graphics.svg()`. */
export const iconSvg = (icon: Icon, color: string) => {
	const width = icon.strokeWidth ?? 2.6;
	const box = icon.box ?? 24;
	const strokes = (icon.stroke ?? [])
		.map(
			(d, i) =>
				`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${
					icon.alphas ? ` stroke-opacity="${icon.alphas[i]}"` : ''
				}/>`,
		)
		.join('');
	const fills = (icon.fill ?? [])
		.map((d) => `<path d="${d}" fill="${color}" stroke="${color}" stroke-width="1" stroke-linejoin="round"/>`)
		.join('');
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}">${fills}${strokes}</svg>`;
};

export const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
