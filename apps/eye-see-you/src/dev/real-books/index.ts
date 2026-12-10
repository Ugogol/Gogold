// GÉNÉRÉ par tooling/debug/pick-real-books.py — ne pas éditer à la main.
// Vrais books des fichiers de publication Math, copiés sans modification.

export const realScenarios = [
] as const;

export const realPools = {
	"base": () => import('./pool-base.json').then((m) => m.default),
	"chance": () => import('./pool-chance.json').then((m) => m.default),
	"convergence": () => import('./pool-convergence.json').then((m) => m.default),
	"eclipse": () => import('./pool-eclipse.json').then((m) => m.default),
	"eveil": () => import('./pool-eveil.json').then((m) => m.default),
	"faceaface": () => import('./pool-faceaface.json').then((m) => m.default),
} as const;
