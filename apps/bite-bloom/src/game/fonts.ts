/**
 * Police de l'UI — servie DEPUIS LE BUILD, sans CDN.
 *
 * L'UI Stake (boutons, montants, modales) écrit tout en `proxima-nova`, que le
 * SDK chargeait depuis Typekit (`use.typekit.net`) : la seule ressource externe
 * du jeu. Proxima Nova est une police commerciale, on ne peut pas la livrer.
 *
 * On enregistre donc sous ce NOM DE FAMILLE la police libre Montserrat (OFL 1.1,
 * licence dans `static/assets/fonts/OFL-Montserrat.txt`), en version variable :
 * un fichier par alphabet couvre toutes les graisses (400 à 900). Les dix
 * composants Stake qui demandent `proxima-nova` restent intacts.
 *
 * `unicode-range` : le navigateur ne télécharge que les alphabets affichés
 * (latin seul pour l'anglais, 38 Ko). Enregistrée à l'import de ce module, AVANT
 * l'initialisation de Pixi, qui attend la police (`preloadFont`).
 */
const FAMILY = 'proxima-nova';

const FACES = [
	{
		url: new URL('../../assets/fonts/montserrat-latin-wght-normal.woff2', import.meta.url).href,
		range: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
	},
	{
		url: new URL('../../assets/fonts/montserrat-latin-ext-wght-normal.woff2', import.meta.url).href,
		range: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
	},
	{
		url: new URL('../../assets/fonts/montserrat-cyrillic-wght-normal.woff2', import.meta.url).href,
		range: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
	},
	{
		url: new URL('../../assets/fonts/montserrat-vietnamese-wght-normal.woff2', import.meta.url).href,
		range: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
	},
];

if (typeof document !== 'undefined' && 'fonts' in document) {
	for (const face of FACES) {
		document.fonts.add(
			new FontFace(FAMILY, `url(${face.url}) format('woff2')`, {
				weight: '100 900',
				style: 'normal',
				display: 'swap',
				unicodeRange: face.range,
			}),
		);
	}
}

/**
 * Lilita One (OFL 1.1, `static/assets/fonts/OFL-LilitaOne.txt`) — la police
 * dans laquelle le pack a peint ses libellés (« CREDIT », « BUY BONUS »). Les
 * images sont livrées SANS ces mots : le jeu les écrit, pour pouvoir passer au
 * vocabulaire social (`social=true`, voir `wording.ts`). Chargée tout de suite,
 * en parallèle de l'attente de `preloadFont` : 11 Ko, prête avant Pixi.
 */
export const LABEL_FONT = 'Lilita One';

const LABEL_FACES = [
	{
		url: new URL('../../assets/fonts/lilita-one-latin-400-normal.woff2', import.meta.url).href,
		range: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
	},
	{
		url: new URL('../../assets/fonts/lilita-one-latin-ext-400-normal.woff2', import.meta.url).href,
		range: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
	},
];

if (typeof document !== 'undefined' && 'fonts' in document) {
	for (const face of LABEL_FACES) {
		document.fonts.add(
			new FontFace(LABEL_FONT, `url(${face.url}) format('woff2')`, { display: 'block', unicodeRange: face.range }),
		);
	}
	document.fonts.load(`16px "${LABEL_FONT}"`, 'CREDIT').catch(() => undefined);
}
