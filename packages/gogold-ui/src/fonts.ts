/// <reference types="vite/client" />
import montserrat from '../assets/fonts/montserrat-800.woff2';
import oswald from '../assets/fonts/oswald-600.woff2';

import { FONTS } from './theme';

/**
 * Polices du kit — Montserrat 800 (titres) et Oswald 600 (noms d'offres),
 * SIL OFL (`assets/fonts/OFL-*.txt`). Enregistrées UNE fois, dès l'import du
 * package : le menu d'achat (HTML) et Pixi (texte) les trouvent par leur nom.
 */
const FACES = [
	{ family: FONTS.title, weight: '800', url: montserrat },
	{ family: FONTS.name, weight: '600', url: oswald },
];

let loading: Promise<unknown> | null = null;

/**
 * Source de la police pour `FontFace`.
 *
 * Le build Stake intègre tous les fichiers importés en `data:` (`config-vite`,
 * `assetsInlineLimit: Infinity`). Or le serveur de jeu Stake Engine n'autorise
 * les polices que depuis le jeu lui-même et Google Fonts (CSP `font-src 'self'
 * https://fonts.gstatic.com`) : une URL `data:` y est REFUSÉE, et la barre
 * s'affichait dans la police de secours du navigateur (à empattements). Une
 * police donnée en OCTETS ne passe par aucune requête — la CSP ne s'applique
 * pas. En dev, Vite sert un vrai fichier : l'URL reste utilisée telle quelle.
 */
const sourceOf = (url: string): string | ArrayBuffer => {
	const match = /^data:[^;,]*;base64,(.*)$/.exec(url);
	if (!match) return `url(${url}) format('woff2')`;
	const binary = atob(match[1]);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes.buffer;
};

export const loadGoGoldFonts = () => {
	if (loading || typeof document === 'undefined' || !('fonts' in document)) return loading ?? Promise.resolve();
	loading = Promise.all(
		FACES.map(async ({ family, weight, url }) => {
			const face = new FontFace(family, sourceOf(url), { weight, display: 'swap' });
			document.fonts.add(face);
			return face.load().catch((error) => console.error('GoGold font', family, error));
		}),
	);
	return loading;
};
