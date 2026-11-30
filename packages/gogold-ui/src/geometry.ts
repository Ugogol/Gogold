/**
 * GÉOMÉTRIE DE LA BARRE GOGOLD — reprise de `barre.css` (kit « control-bar »,
 * archive `source-assets/gogold-ui/control-bar-v2/`). Toutes les mesures du
 * kit sont en u (≈ 0,92 % de la largeur de la scène) ; elles sont converties
 * ici dans l'espace STANDARD de Stake (1920 × 1080, 1080 × 1920…), ancré en
 * bas — celui de `MainContainer standard alignVertical="bottom"`.
 *
 * Trois dispositions :
 *   - `row`   bureau, tablette : une rangée centrée
 *             menu/son · BUY · BALANCE · WIN · BET (jauge) +/− · SPIN · auto/turbo ;
 *   - `split` petite scène couchée (< 720 px, téléphone couché) : deux groupes
 *             de part et d'autre du plateau (montants + menu/son · BUY à gauche,
 *             mise + SPIN · auto/turbo à droite) ;
 *   - `mobile` téléphone debout : montants en haut, puis BUY · auto · SPIN · réglages
 *             (Turbo, son et infos passent dans la fenêtre des réglages).
 *
 * Fonctions pures : aucun accès au DOM, à Pixi ni à l'état du jeu.
 */

export type LayoutKind = 'desktop' | 'tablet' | 'landscape' | 'portrait';

/** Pièce centrée en (x, y), w × h — unités standard. */
export type Box = { x: number; y: number; w: number; h: number };

/** Champ BALANCE / WIN / BET : `x` = bord gauche (`left`) ou centre ; `y` = centre du bloc. */
export type Field = { x: number; y: number; w: number; align: 'left' | 'center' };

export type BarPlacement = {
	kind: 'row' | 'split' | 'mobile';
	/** Unité du kit et 1 px CSS, en unités standard. */
	u: number;
	px: number;
	menu: Box;
	sound: Box | null;
	buy: Box | null;
	auto: Box | null;
	turbo: Box | null;
	plus: Box | null;
	minus: Box | null;
	spin: Box;
	balance: Field;
	win: Field;
	/** Mise : libellé, pastille du montant (chevron), puis la jauge si `slider`. */
	bet: Field & { slider: boolean };
	/** Tailles des textes, en u : libellé, montant, montant de la mise. */
	text: { label: number; amount: number; bet: number };
	/** Hauteur occupée au bas de l'écran (pour le plateau), unités standard. */
	band: number;
};

/** Mesures du kit, en u. */
export const KIT = {
	/** Petits boutons (menu, son, Auto, Turbo), pas de mise (+ / −), Spin, BUY. */
	button: { w: 5, h: 3.4, icon: 2.1 },
	step: { w: 4.1, h: 2.75, icon: 1.65 },
	spin: { w: 9.4, h: 7.2, icon: 5.6, radius: 1.1 },
	buy: { w: 8.4, h: 5.5, label: 2.15 },
	/** Piles menu/son et auto/turbo : écart, décalage du haut (l'inclinaison). */
	stack: { gap: 0.65, shift: 0.5 },
	/** Champ de mise : largeur, pastille, jauge. */
	bet: { w: 9.4, colGap: 0.8, rowGap: 0.55, shift: 0.4, pill: 7.6, slider: 7, track: 0.5, thumb: 1.35 },
	/** Zone d'appui minimale, px CSS (40 pour les boutons empilés). */
	minHit: 44,
} as const;

const ROW = {
	u: 0.0092,
	/**
	 * Tablette (écran presque carré, au doigt) : à 0,92 % les boutons tombaient
	 * sous 35 px. La rangée prend ~ 90 % de la largeur.
	 */
	tabletU: 0.0135,
	minU: 6,
	bottom: 0.042,
	gap: 0.72,
	buyMargin: [0.9, 1.3],
	balance: 10.9,
	win: 7.1,
	betMargin: 0.6,
	text: { label: 1, amount: 1.7, bet: 1.6 },
} as const;

const SPLIT = {
	/** Largeur de scène (px CSS) sous laquelle la rangée se scinde. */
	below: 720,
	u: 0.0125,
	minU: 6.2,
	side: 0.02,
	rowGap: 0.9,
	colGap: 1.1,
	text: { label: 1.2, amount: 2.1, bet: 1.9 },
} as const;

const MOBILE = {
	u: 0.0205,
	minU: 6.6,
	bottom: 0.014,
	gutter: 12,
	/** Spin agrandi (le pouce), petits boutons de part et d'autre. */
	spin: { w: 13, h: 10, icon: 7.4 },
	sideGap: 1.6,
	rowGap: 1.6,
	text: { label: 1.15, amount: 2, bet: 1.9 },
} as const;

/** Hauteur d'un champ, en u : libellé + montant (interligne 1,15). */
const fieldHeight = (t: { label: number; amount: number }) => (t.label + t.amount) * 1.15;
/** Champ de mise : libellé, pastille, jauge. */
const betHeight = (t: { label: number; bet: number }, slider: boolean) =>
	t.label * 1.15 + t.bet * 1.15 + 0.2 + (slider ? 0.3 + KIT.bet.thumb : 0);

type Flags = { buy: boolean; auto: boolean; turbo: boolean };

type Input = {
	layout: LayoutKind;
	standard: { width: number; height: number };
	/** Échelle standard → px CSS (`mainLayoutStandard().scale`). */
	scale: number;
	canvas: { width: number; height: number };
	flags: Flags;
	safeBottom?: number;
};

/** Pile de deux boutons (haut décalé à droite), centrée en (x, y). */
const stack = (x: number, y: number, u: number, top: boolean, bottom: boolean) => {
	const b = KIT.button;
	const dy = (b.h + KIT.stack.gap) / 2;
	const box = (cx: number, cy: number) => ({ x: cx, y: cy, w: b.w * u, h: b.h * u });
	if (top && bottom)
		return { top: box(x + KIT.stack.shift * u, y - dy * u), bottom: box(x, y + dy * u) };
	return { top: top ? box(x, y) : null, bottom: bottom ? box(x, y) : null };
};

const placeRow = ({ layout, standard, scale, flags, safeBottom = 0 }: Input): BarPlacement => {
	const px = 1 / scale;
	const u = Math.max((layout === 'tablet' ? ROW.tabletU : ROW.u) * standard.width, ROW.minU * px);
	const B = KIT.button;
	const height = Math.max(2 * B.h + KIT.stack.gap, KIT.spin.h, KIT.buy.h) * u;
	const y = standard.height - ROW.bottom * standard.height - safeBottom * px - height / 2;

	// Colonnes de gauche à droite (en u) : on avance un curseur.
	let cursor = 0;
	const at = (width: number) => {
		const start = cursor;
		cursor += width + ROW.gap;
		return start;
	};
	const left = at(B.w);
	const buy = flags.buy ? at(ROW.buyMargin[0] + KIT.buy.w + ROW.buyMargin[1]) + ROW.buyMargin[0] : null;
	const balance = at(ROW.balance);
	const win = at(ROW.win);
	const bet = at(KIT.bet.w + KIT.bet.colGap + KIT.step.w + ROW.betMargin);
	const spin = at(KIT.spin.w);
	const right = flags.auto || flags.turbo ? at(B.w) : null;
	const width = cursor - ROW.gap;
	const x0 = standard.width / 2 - (width * u) / 2;
	const X = (v: number) => x0 + v * u;

	const leftStack = stack(X(left + B.w / 2), y, u, true, true);
	const rightStack = right === null ? null : stack(X(right + B.w / 2), y, u, flags.auto, flags.turbo);
	const stepX = X(bet + KIT.bet.w + KIT.bet.colGap + KIT.step.w / 2);
	const stepDy = ((KIT.step.h + KIT.bet.rowGap) / 2) * u;
	const step = (cx: number, cy: number) => ({ x: cx, y: cy, w: KIT.step.w * u, h: KIT.step.h * u });

	return {
		kind: 'row',
		u,
		px,
		menu: leftStack.top!,
		sound: leftStack.bottom,
		buy: buy === null ? null : { x: X(buy + KIT.buy.w / 2), y, w: KIT.buy.w * u, h: KIT.buy.h * u },
		auto: rightStack?.top ?? null,
		turbo: rightStack?.bottom ?? null,
		plus: step(stepX + KIT.bet.shift * u, y - stepDy),
		minus: step(stepX, y + stepDy),
		spin: { x: X(spin + KIT.spin.w / 2), y, w: KIT.spin.w * u, h: KIT.spin.h * u },
		balance: { x: X(balance), y, w: ROW.balance * u, align: 'left' },
		win: { x: X(win), y, w: ROW.win * u, align: 'left' },
		bet: { x: X(bet + KIT.bet.w / 2), y, w: KIT.bet.w * u, align: 'center', slider: true },
		text: ROW.text,
		band: standard.height - (y - height / 2),
	};
};

const placeSplit = ({ standard, scale, canvas, flags, safeBottom = 0 }: Input): BarPlacement => {
	const px = 1 / scale;
	const stageCss = standard.width * scale;
	const u = Math.max(SPLIT.u * stageCss, SPLIT.minU) * px;
	const B = KIT.button;
	const stackH = (2 * B.h + KIT.stack.gap) * u;
	const bottom = standard.height - ROW.bottom * standard.height - safeBottom * px;
	/** Bords RÉELS de l'écran (l'espace standard est centré). */
	const screenLeft = standard.width / 2 - canvas.width / (2 * scale);
	const screenRight = standard.width - screenLeft;
	const side = SPLIT.side * (screenRight - screenLeft);
	const text = SPLIT.text;

	// Groupe de gauche : menu/son · BUY, montants au-dessus.
	const rowY = bottom - stackH / 2;
	const leftX = screenLeft + side;
	const leftStack = stack(leftX + (B.w / 2) * u, rowY, u, true, true);
	const buyX = leftX + (B.w + SPLIT.colGap + KIT.buy.w / 2) * u;
	const fieldsY = rowY - stackH / 2 - SPLIT.rowGap * u - (fieldHeight(text) / 2) * u;
	const balanceW = 10.9 * u;

	// Groupe de droite : SPIN · auto/turbo, mise au-dessus.
	const rightX = screenRight - side;
	const hasStack = flags.auto || flags.turbo;
	const rightStack = hasStack ? stack(rightX - (B.w / 2 + KIT.stack.shift) * u, rowY, u, flags.auto, flags.turbo) : null;
	const spinX = rightX - ((hasStack ? B.w + KIT.stack.shift + SPLIT.colGap : 0) + KIT.spin.w / 2) * u;
	const spinY = bottom - (KIT.spin.h / 2) * u;
	const betH = Math.max(betHeight(text, true), 2 * KIT.step.h + KIT.bet.rowGap);
	const betY = Math.min(spinY - (KIT.spin.h / 2) * u, rowY - stackH / 2) - SPLIT.rowGap * u - (betH / 2) * u;
	const groupW = KIT.bet.w + KIT.bet.colGap + KIT.step.w;
	const betLeft = rightX - groupW * u;
	const stepX = betLeft + (KIT.bet.w + KIT.bet.colGap + KIT.step.w / 2) * u;
	const stepDy = ((KIT.step.h + KIT.bet.rowGap) / 2) * u;
	const step = (cx: number, cy: number) => ({ x: cx, y: cy, w: KIT.step.w * u, h: KIT.step.h * u });

	return {
		kind: 'split',
		u,
		px,
		menu: leftStack.top!,
		sound: leftStack.bottom,
		buy: flags.buy ? { x: buyX, y: rowY, w: KIT.buy.w * u, h: KIT.buy.h * u } : null,
		auto: rightStack?.top ?? null,
		turbo: rightStack?.bottom ?? null,
		plus: step(stepX + KIT.bet.shift * u, betY - stepDy),
		minus: step(stepX, betY + stepDy),
		spin: { x: spinX, y: spinY, w: KIT.spin.w * u, h: KIT.spin.h * u },
		balance: { x: leftX, y: fieldsY, w: balanceW, align: 'left' },
		win: { x: leftX + balanceW + SPLIT.colGap * u, y: fieldsY, w: 7.1 * u, align: 'left' },
		bet: { x: betLeft + (KIT.bet.w / 2) * u, y: betY, w: KIT.bet.w * u, align: 'center', slider: true },
		text,
		// Les deux groupes longent les bords : le plateau, au centre, garde sa hauteur.
		band: 0,
	};
};

const placeMobile = ({ standard, scale, canvas, flags, safeBottom = 0 }: Input): BarPlacement => {
	const px = 1 / scale;
	const u = Math.max(MOBILE.u * canvas.width, MOBILE.minU) * px;
	const B = KIT.button;
	const cx = standard.width / 2;
	const bottom = standard.height - MOBILE.bottom * canvas.height * px - safeBottom * px;
	const text = MOBILE.text;

	// Rangée du pouce : auto · SPIN · réglages, centrée ; BUY contre le bord gauche.
	const spin = { x: cx, y: bottom - (MOBILE.spin.h / 2) * u, w: MOBILE.spin.w * u, h: MOBILE.spin.h * u };
	const sideDx = (MOBILE.spin.w / 2 + MOBILE.sideGap + B.w / 2) * u;
	const small = (x: number) => ({ x, y: spin.y, w: B.w * u, h: B.h * u });
	const screenLeft = cx - canvas.width / (2 * scale);
	const screenW = canvas.width * px;
	const buyW = KIT.buy.w * u;
	const buy = { x: screenLeft + MOBILE.gutter * px + buyW / 2, y: spin.y, w: buyW, h: KIT.buy.h * u };

	// Montants au-dessus, sur trois colonnes.
	const fieldsH = Math.max(fieldHeight(text), betHeight(text, false));
	const fieldsY = spin.y - spin.h / 2 - MOBILE.rowGap * u - (fieldsH / 2) * u;
	const colW = (screenW - 2 * MOBILE.gutter * px) / 3;
	const col = (i: number) => screenLeft + MOBILE.gutter * px + colW * (i + 0.5);

	return {
		kind: 'mobile',
		u,
		px,
		menu: small(cx + sideDx),
		sound: null,
		buy: flags.buy ? buy : null,
		auto: flags.auto ? small(cx - sideDx) : null,
		turbo: null,
		plus: null,
		minus: null,
		spin,
		balance: { x: col(0), y: fieldsY, w: colW * 0.94, align: 'center' },
		win: { x: col(1), y: fieldsY, w: colW * 0.94, align: 'center' },
		bet: { x: col(2), y: fieldsY, w: colW * 0.94, align: 'center', slider: false },
		text,
		band: standard.height - (fieldsY - (fieldsH / 2) * u),
	};
};

/** Spin du téléphone debout : taille de l'icône (en u), pour le dessin. */
export const MOBILE_SPIN_ICON = MOBILE.spin.icon;

/** Place la barre pour le layout courant. */
export const placeBar = (input: Input): BarPlacement => {
	if (input.layout === 'portrait') return placeMobile(input);
	if (input.standard.width * input.scale < SPLIT.below) return placeSplit(input);
	return placeRow(input);
};

/** Hauteur de chaque champ (en u) — pour poser libellés et montants dans leur bloc. */
export const fieldLines = (t: BarPlacement['text'], slider: boolean) => ({
	field: fieldHeight(t),
	bet: betHeight(t, slider),
});
