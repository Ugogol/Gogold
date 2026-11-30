import { defaultFilterVert, Filter, GlProgram, UniformGroup } from 'pixi.js';

import { BOARD_DIMENSIONS } from '../constants';

/**
 * FLAMMES ET HALO DES MULTIPLICATEURS — un seul filtre pour tout le plateau.
 *
 * Il est posé sur un quadrilatère blanc qui couvre la grille (`MultiplierGrid`)
 * et DESSINE, sans lire l'entrée : pour chaque pixel, il retrouve la case qui le
 * contient et y peint
 *   - un halo intérieur le long du bord de la case, à la couleur du palier ;
 *   - des flammes qui montent du bas de la case, de plus en plus hautes avec la
 *     valeur (quelques braises à ×2, la case entière à ×4096), en trois bandes
 *     franches (bord, corps, cœur clair) pour rester dans le dessin cartoon du
 *     jeu plutôt que dans un dégradé de fumée.
 * Les symboles et les chiffres sont dessinés par-dessus (calques supérieurs).
 *
 * Une passe pour 25 cases : un filtre par case coûterait 25 rendus hors écran
 * à chaque image.
 *
 * WebGL seulement, comme `shineFilter` : `pixi-svelte` initialise PIXI en
 * `preference: 'webgl'` ([DIVERGENCE GOGOLD] documentée là-bas). GLSL ES 3.0.
 *
 * `uCells[i]` (i = colonne × lignes + ligne) : x = niveau 0..1 (négatif : pas de
 * multiplicateur), yzw = couleur du palier. Purement visuel : les valeurs
 * viennent du Book via `MultiplierGrid`.
 */

const CELLS = BOARD_DIMENSIONS.x * BOARD_DIMENSIONS.y;

const fragment = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;

uniform float uTime;
// Quadrilatère dans le repère du plateau : origine (xy), taille (zw).
uniform vec4 uQuad;
// Pas de la grille, demi-taille d'une case, origine du centre de la case (0, 0).
uniform vec4 uGrid;
uniform vec4 uCells[${CELLS}];
// Présence des flammes (0..1) : elles naissent à 0 et montent jusqu'à 1.
uniform float uFill[${CELLS}];

float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
        v += a * noise(p);
        p = p * 2.03 + vec2(1.7, 9.2);
        a *= 0.5;
    }
    return v;
}

// Distance signée à un rectangle arrondi de demi-taille b, rayon r (négative dedans).
float roundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main(void)
{
    vec2 uv = vTextureCoord / (uOutputFrame.zw * uInputSize.zw);
    vec2 pos = uQuad.xy + uv * uQuad.zw;

    float pitch = uGrid.x;
    float half_ = uGrid.y;
    vec2 cellF = (pos - uGrid.zw) / pitch + 0.5;
    vec2 cell = floor(cellF);
    if (cell.x < 0.0 || cell.y < 0.0 || cell.x > ${BOARD_DIMENSIONS.x - 1}.0 || cell.y > ${BOARD_DIMENSIONS.y - 1}.0) {
        finalColor = vec4(0.0);
        return;
    }
    int index = int(cell.x) * ${BOARD_DIMENSIONS.y} + int(cell.y);
    // Lecture par boucle : selon le contexte, le pilote compile en GLSL ES 1.0, qui
    // refuse d'indexer un tableau d'uniformes par une variable calculée.
    vec4 data = vec4(-1.0);
    float fill = 0.0;
    for (int i = 0; i < ${CELLS}; i++) {
        if (i == index) {
            data = uCells[i];
            fill = uFill[i];
        }
    }
    float level = data.x;
    if (level < 0.0) {
        finalColor = vec4(0.0);
        return;
    }
    vec3 tint = data.yzw;

    // Repère de la case : [-1, 1], y vers le bas.
    vec2 q = (pos - (uGrid.zw + cell * pitch)) / half_;
    float d = roundedBox(q, vec2(0.92), 0.22);
    float inside = 1.0 - smoothstep(-0.02, 0.02, d);
    // Halo extérieur, dans la gouttière entre deux cases.
    float outer = fill * exp(-max(d, 0.0) / 0.045) * (0.35 + 0.5 * level) * step(0.0, d);
    if (inside <= 0.0 && outer < 0.004) {
        finalColor = vec4(0.0);
        return;
    }
    float seed = hash(cell + 3.1) * 40.0;
    float t = uTime;

    // ── Halo intérieur le long du bord ──
    float rim = fill * exp(-max(-d, 0.0) / (0.10 + 0.08 * level)) * (0.28 + 0.42 * level);
    rim *= 0.85 + 0.15 * sin(t * 3.1 + seed);

    // ── Flammes ──
    // Elles naissent sur le BAS et les CÔTÉS de la case et lèchent vers le haut :
    // la pierre brûle autour du symbole. Distance à la source, normalisée par la
    // portée (0 sur le bord, 1 au bout des flammes), bruit étiré qui MONTE.
    // Dès x2 : quelques langues au-dessus du chiffre, de plus en plus hautes et
    // vives, jusqu'à la case entièrement en feu à x4096. Portée du bas en
    // hauteur de case (0..2) : x2 0,85 (au-dessus du chiffre), x32 1,3, x4096 2.
    // Vitesse de défilement CONSTANTE : la faire dépendre du niveau décalait
    // tout le bruit d'un coup quand le niveau changeait (flammes qui
    // tremblaient pendant une montée de palier). L'intensité passe par la portée.
    float speed = 2.1;
    float sideReach = (0.13 + 0.47 * pow(level, 1.1)) * (0.3 + 0.7 * smoothstep(-1.0, 1.0, q.y)) * fill;
    float bottomReach = (0.85 + 1.15 * pow(level, 0.9)) * fill;
    float sSide = (1.0 - abs(q.x)) / max(sideReach, 0.04);
    float sBottom = (1.0 - q.y) / bottomReach;
    bool fromSide = sSide < sBottom;
    float s = min(sSide, sBottom);
    float along = fromSide ? q.y * 1.4 + step(0.0, q.x) * 5.0 : q.x * 1.8;
    float n = fbm(vec2(along * 2.6 + seed, s * 1.8 + (fromSide ? q.y : -q.y) * 0.8 + t * speed));
    // Langues : le bruit est modulé par un motif de pointes le long de la source,
    // sinon les petites flammes se lisent comme une bande plate.
    float spikes = 0.5 + 0.5 * sin(along * 7.0 + seed * 2.0 + n * 4.0 - t * 2.4);
    float f = 0.2 + 0.75 * n + 0.38 * spikes - s * 1.05;
    float body = smoothstep(0.0, 0.05, f);
    float core = smoothstep(0.0, 0.05, f - 0.42 + 0.12 * level);
    float edge = smoothstep(0.0, 0.05, f + 0.16) - body;

    // Palette de FEU (rouge sombre, orange, jaune), relevée par la couleur du
    // palier ; le cœur blanchit sur les plus gros multiplicateurs.
    // La couleur du palier ne teinte que les gros multiplicateurs : mêlée à
    // l'orange sur les petits, elle donnait un brun terne.
    float tinted = 0.25 * smoothstep(0.3, 1.0, level);
    vec3 dark = mix(vec3(0.62, 0.1, 0.08), tint * 0.5, tinted);
    vec3 mid = mix(vec3(1.0, 0.48, 0.12), tint, tinted);
    vec3 light = mix(vec3(1.0, 0.88, 0.4), vec3(1.0, 0.98, 0.92), smoothstep(0.6, 1.0, level));
    vec3 col = dark * edge + mid * (body - core) + light * core;
    // Les petits paliers restent un peu plus discrets : une grille pleine de x2
    // ne doit pas brûler comme une grille de x4096.
    float a = (edge * 0.9 + body) * (0.9 + 0.1 * smoothstep(0.0, 0.4, level));

    // Halo derrière les flammes.
    vec3 outCol = col * a + tint * rim * (1.0 - a);
    float outA = a + rim * (1.0 - a);
    outCol *= inside;
    outA *= inside;
    // Halo extérieur sous tout le reste.
    vec3 glow = mix(tint, vec3(1.0), 0.25) * outer;
    finalColor = vec4(outCol + glow * (1.0 - outA), outA + outer * (1.0 - outA));
}
`;

export class MultiplierFlameFilter extends Filter {
	constructor() {
		const flameUniforms = new UniformGroup({
			uTime: { value: 0, type: 'f32' },
			uQuad: { value: new Float32Array(4), type: 'vec4<f32>' },
			uGrid: { value: new Float32Array(4), type: 'vec4<f32>' },
			uCells: { value: new Float32Array(CELLS * 4).fill(-1), type: 'vec4<f32>', size: CELLS },
			uFill: { value: new Float32Array(CELLS), type: 'f32', size: CELLS },
		});
		super({
			glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: 'bite-bloom-multiplier-flames' }),
			resources: { flameUniforms },
			resolution: 'inherit',
			antialias: 'inherit',
		});
	}

	private get uniforms() {
		return this.resources.flameUniforms.uniforms;
	}

	set time(value: number) {
		this.uniforms.uTime = value;
	}

	/** Quadrilatère filtré, dans le repère du plateau. */
	setQuad(x: number, y: number, width: number, height: number) {
		const quad = this.uniforms.uQuad as Float32Array;
		quad[0] = x;
		quad[1] = y;
		quad[2] = width;
		quad[3] = height;
	}

	/** Pas de la grille, demi-taille d'une case, centre de la case (0, 0). */
	setGrid(pitch: number, halfCell: number, originX: number, originY: number) {
		const grid = this.uniforms.uGrid as Float32Array;
		grid[0] = pitch;
		grid[1] = halfCell;
		grid[2] = originX;
		grid[3] = originY;
	}

	/** Niveau (0..1, négatif : rien), couleur (0xRRGGBB) et présence (0..1) d'une case. */
	setCell(reel: number, row: number, level: number, color: number, fill = 1) {
		(this.uniforms.uFill as Float32Array)[reel * BOARD_DIMENSIONS.y + row] = fill;
		const cells = this.uniforms.uCells as Float32Array;
		const i = (reel * BOARD_DIMENSIONS.y + row) * 4;
		cells[i] = level;
		cells[i + 1] = ((color >> 16) & 0xff) / 255;
		cells[i + 2] = ((color >> 8) & 0xff) / 255;
		cells[i + 3] = (color & 0xff) / 255;
	}

	/** Les uniformes modifiés en place doivent être signalés. */
	commit() {
		this.resources.flameUniforms.update();
	}
}
