// Types de la livraison DA v2 (`materialPhaseTwo.mjs`), limités à ce que le jeu appelle.
export const paletteOrder: readonly string[];
export function createPhaseTwoPaletteReader(skeleton: unknown, palettes: unknown): () => Float32Array | null;
