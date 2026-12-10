import {
	Buffer,
	BufferUsage,
	Container,
	Geometry,
	Mesh,
	MeshGeometry,
	Rectangle,
	Shader,
	Sprite,
	Texture,
	UniformGroup,
} from 'pixi.js';

import { paletteGLSL } from './scene/material.mjs';
import sceneStars from './sceneStars.json';

/**
 * ATMOSPHÈRE DE LA SCÈNE — fumée, halos de lumière, poussière d'étoiles,
 * étoiles vivantes, dans le repère de la scène (1670×932). Deux calques :
 *
 *   `under`  entre le fond codé et les yeux : les étoiles peintes du fond
 *   `over`   devant les yeux, derrière le plateau : fumée, halos, poussière
 *
 * Rien de transparent ne passe SOUS les paupières : un effet qui s'arrête net
 * sur leur bord trahit la découpe. Tout passe donc devant, et un masque
 * épargne l'ouverture des yeux (blanc, iris) pour ne jamais voiler le regard.
 * Ce masque est CALCULÉ dans le shader du calque (`HAZE_FRAGMENT`) : posé en
 * `container.mask`, il passait par l'AlphaMask de Pixi, donc par une texture
 * de la taille de l'écran (anticrénelée) à chaque image, en permanence.
 *
 *   fumée     volutes blanches (`scripts/make-smoke.py`) qui dérivent,
 *             tournent et respirent, plus denses aux coins
 *   halos     lumière douce sur les paupières, qui respire
 *   poussière grains de lumière fixes, qui scintillent et flottent ; plus
 *             rares au centre, où se trouve le plateau
 *   étoiles   découpées du fond livré (`scripts/extract-stars.py`) : les
 *             grandes se balancent, les petites scintillent, chacune avec un
 *             léger éclat
 *
 * Tout prend la couleur de la palette en cours : les étoiles passent par le
 * même shader que le fond, et partagent ses uniformes ; la fumée et les halos
 * sont teintés par la couleur que la palette donne aux volutes du décor.
 * Purement décoratif : rien ne dépend d'un résultat, et tout est déterministe
 * (aucun hasard au chargement).
 */

type Vec4 = Float32Array;
type PaletteUniforms = UniformGroup & { uniforms: { uRed: Vec4; uGreen: Vec4; uBlue: Vec4 } };
type Backdrop = { mesh: Mesh };

/** Matière des volutes claires du décor : la palette en donne la couleur de lumière. */
const STROKE_MATERIAL = [0.2, 0.6902, 0.7255] as const;

const TAU = Math.PI * 2;
const SCENE_WIDTH = 1670;
const SCENE_HEIGHT = 932;

const SMOKE = [
	// Coin haut gauche
	{ x: 190, y: 110, size: 720, alpha: [0.3, 0.5], spin: 0.018, drift: 30, period: 47, variant: 0 },
	{ x: 330, y: 50, size: 520, alpha: [0.18, 0.34], spin: -0.024, drift: 22, period: 61, variant: 1 },
	{ x: 70, y: 190, size: 420, alpha: [0.16, 0.3], spin: 0.03, drift: 18, period: 39, variant: 2 },
	// Coin haut droit
	{ x: 1480, y: 110, size: 740, alpha: [0.3, 0.5], spin: -0.016, drift: 28, period: 53, variant: 1 },
	{ x: 1340, y: 45, size: 500, alpha: [0.18, 0.34], spin: 0.022, drift: 22, period: 67, variant: 0 },
	{ x: 1600, y: 190, size: 420, alpha: [0.16, 0.3], spin: -0.028, drift: 18, period: 44, variant: 2 },
	// Coin bas gauche
	{ x: 200, y: 830, size: 780, alpha: [0.32, 0.52], spin: -0.02, drift: 30, period: 58, variant: 2 },
	{ x: 400, y: 900, size: 560, alpha: [0.18, 0.34], spin: 0.026, drift: 22, period: 43, variant: 0 },
	{ x: 70, y: 770, size: 420, alpha: [0.16, 0.3], spin: -0.03, drift: 18, period: 49, variant: 1 },
	// Coin bas droit
	{ x: 1470, y: 830, size: 780, alpha: [0.32, 0.52], spin: 0.019, drift: 30, period: 51, variant: 2 },
	{ x: 1270, y: 905, size: 540, alpha: [0.18, 0.34], spin: -0.025, drift: 22, period: 71, variant: 1 },
	{ x: 1600, y: 770, size: 420, alpha: [0.16, 0.3], spin: 0.03, drift: 18, period: 41, variant: 0 },
	// Haut et bas, au-dessus et sous le plateau
	{ x: 640, y: 40, size: 620, alpha: [0.16, 0.3], spin: 0.015, drift: 34, period: 63, variant: 1 },
	{ x: 1030, y: 55, size: 600, alpha: [0.16, 0.3], spin: -0.017, drift: 34, period: 57, variant: 2 },
	{ x: 620, y: 905, size: 640, alpha: [0.18, 0.32], spin: -0.014, drift: 34, period: 69, variant: 0 },
	{ x: 1050, y: 895, size: 620, alpha: [0.18, 0.32], spin: 0.016, drift: 34, period: 59, variant: 1 },
	// Au-dessus et au-dessous des yeux, sur les paupières, sans toucher l'ouverture
	{ x: 270, y: 170, size: 480, alpha: [0.14, 0.26], spin: -0.012, drift: 24, period: 73, variant: 1 },
	{ x: 1400, y: 170, size: 480, alpha: [0.14, 0.26], spin: 0.012, drift: 24, period: 77, variant: 2 },
	{ x: 290, y: 770, size: 480, alpha: [0.14, 0.26], spin: 0.013, drift: 24, period: 65, variant: 0 },
	{ x: 1380, y: 770, size: 480, alpha: [0.14, 0.26], spin: -0.013, drift: 24, period: 61, variant: 1 },
	// Entre les yeux, derrière le plateau (visible sur les écrans larges)
	{ x: 835, y: 470, size: 640, alpha: [0.1, 0.2], spin: 0.01, drift: 24, period: 81, variant: 2 },
] as const;

/**
 * Mouvement des volutes. Les rayons et périodes de `SMOKE` sont mis à l'échelle
 * ici : la fumée doit se voir bouger, sans jamais tourbillonner.
 */
const SMOKE_MOTION = { drift: 2.2, tempo: 2.2, spin: 2 } as const;

/** Ouvertures des yeux (blanc et iris) épargnées par le calque `over`. */
const EYE_OPENINGS = [
	{ x: 271, y: 482, rx: 232, ry: 120 },
	{ x: 1400, y: 482, rx: 232, ry: 120 },
] as const;

/** Poussière d'étoiles : grains lointains, petits et nombreux, puis proches. */
const DUST = [
	{ count: 220, size: [2, 4.5], alpha: [0.25, 0.75], drift: 8, seed: 1 },
	{ count: 70, size: [4, 7.5], alpha: [0.35, 0.95], drift: 16, seed: 2 },
] as const;
const DUST_TINT = 0xfff3dc;

/** Lumière posée sur les paupières, au-dessus et au-dessous de chaque œil. */
const HALOS = [
	{ x: 255, y: 250, width: 720, height: 300, alpha: [0.16, 0.3], period: 7.5, phase: 0 },
	{ x: 1415, y: 250, width: 720, height: 300, alpha: [0.16, 0.3], period: 8.3, phase: 2.1 },
	{ x: 255, y: 705, width: 680, height: 260, alpha: [0.12, 0.24], period: 9.1, phase: 4.2 },
	{ x: 1415, y: 705, width: 680, height: 260, alpha: [0.12, 0.24], period: 8.7, phase: 1.3 },
] as const;

// ── Textures de lumière et de fumée : calculées, pas dessinées ───────────────

const canvasTexture = (size: number, alphaAt: (x: number, y: number) => number) => {
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const context = canvas.getContext('2d')!;
	const image = context.createImageData(size, size);
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const i = (y * size + x) * 4;
			image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
			image.data[i + 3] = Math.round(255 * Math.min(1, Math.max(0, alphaAt(x / size, y / size))));
		}
	}
	context.putImageData(image, 0, 0);
	return Texture.from(canvas);
};

/** Point de lumière : chute gaussienne, aucun contour. */
const glowTexture = () =>
	canvasTexture(128, (u, v) => {
		const d2 = ((u - 0.5) * 2) ** 2 + ((v - 0.5) * 2) ** 2;
		return Math.exp(-d2 * 4.8);
	});

/** Pseudo-hasard à graine fixe : même poussière à chaque chargement. */
const seeded = (seed: number) => {
	let state = seed * 2654435761;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

// ── Calque `over` : fumée, halos et poussière en un seul maillage ───────────

/**
 * Nature d'un quadrilatère : 0 à 2, une des trois fumées ; sinon la lueur. Une
 * lumière (halo, grain) est posée en DEUX temps, pour garder le rendu d'avant
 * (lumières additionnées à la fumée, puis le tout posé sur le décor) sans
 * texture intermédiaire : `VEIL`, sous la fumée, retire au décor la part que la
 * lumière couvre ; `HALO` ou `GRAIN`, devant, n'ajoute que sa couleur.
 */
const HALO = 3;
const GRAIN = 4;
const VEIL = 5;

const glslFloat = (value: number) => value.toFixed(4);
const glslColor = (hex: number) =>
	[hex >> 16, (hex >> 8) & 255, hex & 255].map((channel) => glslFloat(channel / 255)).join(',');

const HAZE_VERTEX = `in vec2 aPosition;
in float aAlpha;
in vec3 aQuad;
out vec2 vScene;
out vec2 vUV;
out float vAlpha;
out float vKind;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main(){
  vec3 point=uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.0);
  gl_Position=vec4(point.xy,0.0,1.0);
  vScene=aPosition;
  vUV=aQuad.xy;
  vAlpha=aAlpha;
  vKind=aQuad.z;
}`;

/**
 * `opening` : transparent jusqu'à 62 % du rayon de l'ouverture d'un œil, opaque
 * au-delà du rayon ; au cube, le fondu exact qu'appliquait l'AlphaMask de Pixi.
 * Rien ne sort de la scène (en portrait, les volutes dépassent de ses bords).
 */
const HAZE_FRAGMENT = `precision highp float;
in vec2 vScene;
in vec2 vUV;
in float vAlpha;
in float vKind;
uniform sampler2D uSmoke0;
uniform sampler2D uSmoke1;
uniform sampler2D uSmoke2;
uniform sampler2D uGlow;
uniform vec3 uLight;
uniform vec4 uWorldColorAlpha;
uniform vec4 uColor;
float opening(vec2 center,vec2 radius){
  return clamp((length((vScene-center)/radius)-0.62)/0.38,0.0,1.0);
}
void main(){
  vec4 texel;
  if(vKind<0.5) texel=texture2D(uSmoke0,vUV);
  else if(vKind<1.5) texel=texture2D(uSmoke1,vUV);
  else if(vKind<2.5) texel=texture2D(uSmoke2,vUV);
  else texel=texture2D(uGlow,vUV);
  vec2 inside=step(vec2(0.0),vScene)*step(vScene,vec2(${glslFloat(SCENE_WIDTH)},${glslFloat(SCENE_HEIGHT)}));
  float open=min(${EYE_OPENINGS.map(
		(eye) =>
			`opening(vec2(${glslFloat(eye.x)},${glslFloat(eye.y)}),vec2(${glslFloat(eye.rx)},${glslFloat(eye.ry)}))`,
	).join(',')});
  vec4 tint=vec4(uLight,1.0);
  if(vKind>4.5) tint=vec4(0.0,0.0,0.0,1.0);
  else if(vKind>3.5) tint=vec4(${glslColor(DUST_TINT)},0.0);
  else if(vKind>2.5) tint.a=0.0;
  gl_FragColor=texel*tint*(vAlpha*open*open*open*inside.x*inside.y)*uWorldColorAlpha*uColor;
}`;

/** Sommets d'un quadrilatère : coin (−½ ou ½) sur chaque axe. */
const CORNERS = [
	[-0.5, -0.5],
	[0.5, -0.5],
	[0.5, 0.5],
	[-0.5, 0.5],
] as const;

/**
 * Tous les quadrilatères du calque, dessinés en UN appel : la position et
 * l'opacité de chacun sont réécrites à chaque image (`place`), sa texture ne
 * change pas. `kinds` : 0 à 2 pour les fumées, `HALO`, `GRAIN`, `VEIL`.
 */
const createHaze = (kinds: number[], smokes: readonly [Texture, Texture, Texture], glow: Texture) => {
	const FLOATS = 3; // x, y, opacité
	const vertices = new Float32Array(kinds.length * 4 * FLOATS);
	const moving = new Buffer({ data: vertices, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST });
	const geometry = new Geometry({
		attributes: {
			aPosition: { buffer: moving, format: 'float32x2', stride: FLOATS * 4, offset: 0 },
			aAlpha: { buffer: moving, format: 'float32', stride: FLOATS * 4, offset: 8 },
			aQuad: {
				buffer: new Float32Array(kinds.flatMap((kind) => CORNERS.flatMap(([x, y]) => [x + 0.5, y + 0.5, kind]))),
				format: 'float32x3',
			},
		},
		indexBuffer: new Uint16Array(kinds.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner))),
	});
	const light = new UniformGroup({ uLight: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' } });
	const shader = Shader.from({
		gl: { vertex: HAZE_VERTEX, fragment: HAZE_FRAGMENT },
		resources: {
			uSmoke0: smokes[0].source,
			uSmoke1: smokes[1].source,
			uSmoke2: smokes[2].source,
			uGlow: glow.source,
			light,
		},
	});
	const mesh = new Mesh({ geometry, shader });
	return {
		mesh,
		place: (index: number, x: number, y: number, width: number, height: number, rotation: number, alpha: number) => {
			const cos = Math.cos(rotation);
			const sin = Math.sin(rotation);
			let at = index * 4 * FLOATS;
			for (const [cx, cy] of CORNERS) {
				const dx = cx * width;
				const dy = cy * height;
				vertices[at++] = x + dx * cos - dy * sin;
				vertices[at++] = y + dx * sin + dy * cos;
				vertices[at++] = alpha;
			}
		},
		/** Envoie les quadrilatères placés ; `tint` : lumière de la palette en cours. */
		commit: (tint: number) => {
			const color = light.uniforms.uLight as Float32Array;
			color[0] = (tint >> 16) / 255;
			color[1] = ((tint >> 8) & 255) / 255;
			color[2] = (tint & 255) / 255;
			light.update();
			moving.update();
		},
		destroy: () => {
			mesh.destroy();
			shader.destroy();
			geometry.destroy(true);
		},
	};
};

// ── Étoiles : découpées du fond, recolorées par le shader du fond ────────────

const STAR_VERTEX = `in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main(){
  vec3 point=uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.0);
  gl_Position=vec4(point.xy,0.0,1.0);
  vUV=aUV;
}`;

const STAR_FRAGMENT = `precision highp float;
in vec2 vUV;
uniform sampler2D uMask;
uniform vec4 uRed;
uniform vec4 uGreen;
uniform vec4 uBlue;
uniform vec3 uStar;
uniform vec4 uWorldColorAlpha;
uniform vec4 uColor;
${paletteGLSL}
void main(){
  float a=texture2D(uMask,vUV).r;
  vec3 rgb=palette(uStar,uRed,uGreen,uBlue);
  gl_FragColor=vec4(rgb*a,a)*uWorldColorAlpha*uColor;
}`;

type StarSpec = (typeof sceneStars.stars)[number];

const createStar = (spec: StarSpec, mask: Texture, palette: PaletteUniforms) => {
	const [maskWidth, maskHeight] = sceneStars.mask;
	const [rx, ry, rw, rh] = spec.rect;
	const w = spec.width / 2;
	const h = spec.height / 2;
	const u0 = rx / maskWidth;
	const v0 = ry / maskHeight;
	const u1 = (rx + rw) / maskWidth;
	const v1 = (ry + rh) / maskHeight;
	const geometry = new MeshGeometry({
		positions: new Float32Array([-w, -h, w, -h, w, h, -w, h]),
		uvs: new Float32Array([u0, v0, u1, v0, u1, v1, u0, v1]),
		indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
	});
	const starUniforms = new UniformGroup({
		uStar: { value: new Float32Array(spec.material), type: 'vec3<f32>' },
	});
	const shader = Shader.from({
		gl: { vertex: STAR_VERTEX, fragment: STAR_FRAGMENT },
		resources: { uMask: mask.source, paletteUniforms: palette, starUniforms },
	});
	const mesh = new Mesh({ geometry, shader, texture: mask });
	mesh.position.set(spec.x, spec.y);
	return { mesh, destroy: () => (mesh.destroy(), shader.destroy(), geometry.destroy()) };
};

// ── Calque complet ──────────────────────────────────────────────────────────

export type SceneAtmosphere = {
	/** Sous les yeux : les étoiles. */
	under: Container;
	/** Devant les yeux, derrière le plateau : fumée, halos et poussière. */
	over: Container;
	update: (nowMs: number) => void;
	destroy: () => void;
};

export const createSceneAtmosphere = (
	backdrop: Backdrop,
	starMask: Texture,
	smokes: readonly [Texture, Texture, Texture],
): SceneAtmosphere => {
	const palette = (backdrop.mesh.shader as unknown as { resources: { paletteUniforms: PaletteUniforms } }).resources
		.paletteUniforms;

	const glow = glowTexture();
	const under = new Container();
	const over = new Container();
	// Rien n'en sort (shader) : Pixi n'a pas à mesurer les sommets.
	over.boundsArea = new Rectangle(0, 0, SCENE_WIDTH, SCENE_HEIGHT);

	const dust = DUST.flatMap((layer) => {
		const random = seeded(layer.seed);
		const grains = [];
		while (grains.length < layer.count) {
			const x = random() * SCENE_WIDTH;
			const y = random() * SCENE_HEIGHT;
			// plus rare au centre : le plateau s'y trouve
			const cx = (x - SCENE_WIDTH / 2) / (SCENE_WIDTH * 0.3);
			const cy = (y - SCENE_HEIGHT / 2) / (SCENE_HEIGHT * 0.42);
			if (random() > 1 - 0.85 * Math.exp(-(cx * cx + cy * cy) * 1.2)) continue;
			const size = layer.size[0] + (layer.size[1] - layer.size[0]) * random() ** 3;
			grains.push({
				x,
				y,
				// la texture de lueur est une gaussienne : le grain visible en fait ~1/3
				size: size * 3,
				drift: layer.drift * (0.5 + random()),
				alpha: layer.alpha[0] + (layer.alpha[1] - layer.alpha[0]) * random(),
				period: 3 + random() * 4,
				driftPeriod: 18 + random() * 22,
				phase: random() * TAU,
			});
		}
		return grains;
	});

	// Ordre de dessin, du fond vers l'avant : voiles des lumières, fumée, halos, poussière.
	const lights = [...HALOS.map(() => HALO), ...dust.map(() => GRAIN)];
	const haze = createHaze(
		[...lights.map(() => VEIL), ...SMOKE.map((spec) => spec.variant), ...lights],
		smokes,
		glow,
	);
	over.addChild(haze.mesh);
	/** Place une lumière : son voile et sa couleur. */
	const placeLight = (index: number, x: number, y: number, width: number, height: number, alpha: number) => {
		haze.place(index, x, y, width, height, 0, alpha);
		haze.place(lights.length + SMOKE.length + index, x, y, width, height, 0, alpha);
	};

	const stars = sceneStars.stars.map((spec, index) => {
		const big = spec.area > 1000;
		const sparkle = new Sprite({ texture: glow, anchor: 0.5, blendMode: 'add' });
		sparkle.position.set(spec.x, spec.y);
		sparkle.width = sparkle.height = Math.max(spec.width, spec.height) * (big ? 2.2 : 4);
		const star = createStar(spec, starMask, palette);
		under.addChild(sparkle, star.mesh);
		// Rythmes fixes, différents pour chaque étoile.
		const phase = index * 2.399;
		const period = big ? 5.5 + (index % 3) * 1.3 : 2.2 + (index % 4) * 0.55;
		return { spec, big, sparkle, star, phase, period };
	});

	/** Couleur de lumière de la palette en cours (celle des volutes du décor). */
	const lightTint = () => {
		const { uRed, uGreen, uBlue } = palette.uniforms;
		const [a, b, c] = STROKE_MATERIAL;
		const channel = (row: Vec4) => Math.min(1, Math.max(0, row[0] * a + row[1] * b + row[2] * c + row[3]));
		return (
			(Math.round(channel(uRed) * 255) << 16) | (Math.round(channel(uGreen) * 255) << 8) | Math.round(channel(uBlue) * 255)
		);
	};

	const update = (nowMs: number) => {
		const t = nowMs / 1000;
		const tint = lightTint();

		let quad = lights.length;
		for (const spec of SMOKE) {
			const angle = ((t * SMOKE_MOTION.tempo) / spec.period) * TAU + spec.variant;
			const drift = spec.drift * SMOKE_MOTION.drift;
			const breath = 0.5 + 0.5 * Math.sin(angle * 1.3);
			haze.place(
				quad++,
				spec.x + Math.cos(angle) * drift,
				spec.y + Math.sin(angle * 0.8) * drift * 0.6,
				spec.size,
				spec.size,
				t * spec.spin * SMOKE_MOTION.spin + spec.variant,
				spec.alpha[0] + (spec.alpha[1] - spec.alpha[0]) * breath,
			);
		}

		let light = 0;
		for (const spec of HALOS) {
			const breath = 0.5 + 0.5 * Math.sin((t / spec.period) * TAU + spec.phase);
			placeLight(
				light++,
				spec.x,
				spec.y,
				spec.width,
				spec.height,
				spec.alpha[0] + (spec.alpha[1] - spec.alpha[0]) * breath,
			);
		}

		for (const grain of dust) {
			const sway = (t / grain.driftPeriod) * TAU + grain.phase;
			const twinkle = 0.5 + 0.5 * Math.sin((t / grain.period) * TAU + grain.phase);
			placeLight(
				light++,
				grain.x + Math.sin(sway) * grain.drift,
				grain.y + Math.cos(sway * 0.7) * grain.drift * 0.7,
				grain.size,
				grain.size,
				grain.alpha * (0.35 + 0.65 * twinkle),
			);
		}
		haze.commit(tint);

		for (const { spec, big, sparkle, star, phase, period } of stars) {
			const wave = Math.sin((t / period) * TAU + phase);
			const pulse = 0.5 + 0.5 * wave;
			sparkle.tint = tint;
			if (big) {
				// Balancement lent et petit flottement ; l'éclat respire.
				star.mesh.rotation = 0.07 * wave;
				star.mesh.position.set(spec.x + 1.2 * Math.sin((t / period) * TAU * 0.5 + phase), spec.y + 1.6 * Math.cos((t / period) * TAU * 0.5 + phase));
				sparkle.alpha = 0.08 + 0.18 * pulse;
			} else {
				// Les petites étoiles scintillent.
				star.mesh.alpha = 0.35 + 0.65 * pulse;
				sparkle.alpha = 0.04 + 0.22 * pulse * pulse;
			}
		}
	};

	update(performance.now());

	return {
		under,
		over,
		update,
		destroy: () => {
			for (const { star } of stars) star.destroy();
			under.destroy({ children: true });
			haze.destroy();
			over.destroy({ children: true });
			glow.destroy(true);
			// Les volutes sont des assets chargés : le chargeur les possède.
		},
	};
};
