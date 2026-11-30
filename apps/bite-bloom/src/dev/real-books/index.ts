// GÉNÉRÉ par tooling/debug/pick-real-books.py — ne pas éditer à la main.
// Vrais books des fichiers de publication Math, copiés sans modification.

export const realScenarios = [
	{ name: "base-no-win", label: "Base — sans gain", mode: "base", bookId: 8, load: () => import('./base-no-win.json').then((m) => m.default) },
	{ name: "base-small-win", label: "Base — petit gain", mode: "base", bookId: 41, load: () => import('./base-small-win.json').then((m) => m.default) },
	{ name: "base-cascades", label: "Base — cascades en chaîne", mode: "base", bookId: 65, load: () => import('./base-cascades.json').then((m) => m.default) },
	{ name: "base-wild-connection", label: "Base — connexion du Wild", mode: "base", bookId: 71, load: () => import('./base-wild-connection.json').then((m) => m.default) },
	{ name: "base-near-bonus", label: "Base — Wild à 3 charges", mode: "base", bookId: 2028, load: () => import('./base-near-bonus.json').then((m) => m.default) },
	{ name: "base-multipliers", label: "Base — gros multiplicateurs", mode: "base", bookId: 65, load: () => import('./base-multipliers.json').then((m) => m.default) },
	{ name: "bonus-rage", label: "Bonus — Rage (pouvoir des Free Spins)", mode: "base", bookId: 15, load: () => import('./bonus-rage.json').then((m) => m.default) },
	{ name: "bonus-snake", label: "Bonus — Wild Surf (pouvoir des Free Spins)", mode: "base", bookId: 29, load: () => import('./bonus-snake.json').then((m) => m.default) },
	{ name: "bonus-split", label: "Bonus — Wild Split (pouvoir des Free Spins)", mode: "base", bookId: 38, load: () => import('./bonus-split.json').then((m) => m.default) },
	{ name: "base-bonus", label: "Base — Bonus (4 charges, parcours complet)", mode: "base", bookId: 3, load: () => import('./base-bonus.json').then((m) => m.default) },
	{ name: "base-bonus-retrigger", label: "Base — Bonus avec retrigger", mode: "base", bookId: 1, load: () => import('./base-bonus-retrigger.json').then((m) => m.default) },
	{ name: "base-super-bonus", label: "Base — Super Bonus (Super Wild)", mode: "base", bookId: 18, load: () => import('./base-super-bonus.json').then((m) => m.default) },
	{ name: "base-big-win", label: "Big Win", mode: "base", bookId: 5, load: () => import('./base-big-win.json').then((m) => m.default) },
	{ name: "base-mega-win", label: "Mega Win", mode: "base", bookId: 15, load: () => import('./base-mega-win.json').then((m) => m.default) },
	{ name: "base-epic-win", label: "Epic Win", mode: "base", bookId: 1, load: () => import('./base-epic-win.json').then((m) => m.default) },
	{ name: "base-max-win", label: "Max Win", mode: "base", bookId: 65, load: () => import('./base-max-win.json').then((m) => m.default) },
	{ name: "buy-bonus", label: "Bonus Buy — Bonus", mode: "bonus", bookId: 7, load: () => import('./buy-bonus.json').then((m) => m.default) },
	{ name: "buy-retrigger", label: "Bonus Buy — retrigger", mode: "bonus", bookId: 22, load: () => import('./buy-retrigger.json').then((m) => m.default) },
	{ name: "buy-max-win", label: "Bonus Buy — Max Win", mode: "bonus", bookId: 40, load: () => import('./buy-max-win.json').then((m) => m.default) },
	{ name: "buy-super-bonus", label: "Super Bonus Buy — Super Bonus", mode: "super_bonus", bookId: 6, load: () => import('./buy-super-bonus.json').then((m) => m.default) },
	{ name: "x32-win", label: "Spin x32 — gain (grille à x32)", mode: "spin_x32", bookId: 80, load: () => import('./x32-win.json').then((m) => m.default) },
	{ name: "x32-bonus", label: "Spin x32 — Bonus déclenché", mode: "spin_x32", bookId: 1, load: () => import('./x32-bonus.json').then((m) => m.default) },
	{ name: "wild-spins-bonus", label: "Wild Spins : Bonus (Wild garanti)", mode: "wild_spins", bookId: 7, load: () => import('./wild-spins-bonus.json').then((m) => m.default) },
] as const;

export const realPools = {
	"base": () => import('./pool-base.json').then((m) => m.default),
	"buy": () => import('./pool-buy.json').then((m) => m.default),
	"x32": () => import('./pool-x32.json').then((m) => m.default),
	"superbuy": () => import('./pool-superbuy.json').then((m) => m.default),
	"wild-spins": () => import('./pool-wild-spins.json').then((m) => m.default),
} as const;
