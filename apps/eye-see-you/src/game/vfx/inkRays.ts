import { Mesh, MeshGeometry, Shader, Texture, UniformGroup } from 'pixi.js';

/**
 * RAYONS D'ENCRE derrière le panneau d'un gros gain (MEGA et plus) : rayons
 * PLATS, inégaux, à bord net, comme les traits de la scène — pas un faisceau
 * photographique. Un quadrilatère et un shader : ni filtre, ni rendu hors écran.
 * Deux tons (une arête plus claire sur un flanc) ; chaque rayon a sa longueur et
 * finit en pointe ; rotation lente. Le centre reste caché derrière le panneau.
 */
const VERTEX = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  vec3 point = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0);
  gl_Position = vec4(point.xy, 0.0, 1.0);
  vUV = aUV;
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUV;
uniform vec3 uTint;
uniform vec3 uEdge;
uniform float uTime;
uniform float uOpen;
uniform float uAlpha;
uniform float uCount;
uniform float uPixel;
uniform vec4 uWorldColorAlpha;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void main() {
  vec2 p = vUV * 2.0 - 1.0;
  float r = length(p);
  float k = (atan(p.y, p.x) / 6.2831853 + uTime) * uCount;
  float id = mod(floor(k), uCount);
  float h = hash(id + 1.0);
  float side = fract(k) - 0.5 + (h - 0.5) * 0.24;
  // Trait effilé : il s'ouvre depuis le plateau, puis se referme en pointe.
  float reach = uOpen * mix(0.5, 1.0, hash(id + 7.0));
  float along = clamp(r / max(reach, 0.001), 0.0, 1.0);
  float wide = mix(0.07, 0.2, h) * (1.0 - along * along);
  // Bord net à toute distance : un demi-pixel d'anticrénelage, mesuré à l'écran.
  float soft = max(uPixel * uCount / (6.2831853 * max(r, 0.02)), 0.0005);
  float ray = (1.0 - smoothstep(wide - soft, wide + soft, abs(side))) * step(0.002, wide);
  // Arête claire sur un seul flanc : lumière dessinée, pas dégradée.
  float edge = smoothstep(wide * 0.5 - soft, wide * 0.5 + soft, side);
  float fall = 1.0 - smoothstep(0.15, 1.0, along);
  // Rien à l'horizontale : les yeux y sont, et leurs paupières couperaient le trait.
  float clear = smoothstep(0.34, 0.72, abs(p.y) / max(r, 0.001));
  float alpha = ray * fall * clear * uAlpha;
  vec3 color = mix(uTint, uEdge, edge * 0.7);
  gl_FragColor = vec4(color * alpha, alpha) * uWorldColorAlpha;
}`;

const rgb = (hex: number) => new Float32Array([((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]);

export const createInkRays = () => {
	const uniforms = new UniformGroup({
		uTint: { value: rgb(0xe0a64e), type: 'vec3<f32>' },
		uEdge: { value: rgb(0xfff3dc), type: 'vec3<f32>' },
		uTime: { value: 0, type: 'f32' },
		uOpen: { value: 0, type: 'f32' },
		uAlpha: { value: 0, type: 'f32' },
		uCount: { value: 26, type: 'f32' },
		uPixel: { value: 0.001, type: 'f32' },
	});
	const geometry = new MeshGeometry({
		positions: new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]),
		uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
		indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
	});
	const shader = Shader.from({
		gl: { vertex: VERTEX, fragment: FRAGMENT, name: 'eye-see-you-rays' },
		resources: { uniforms },
	});
	const mesh = new Mesh({ geometry, shader, texture: Texture.WHITE });
	mesh.visible = false;

	return {
		mesh,
		/** `open` 0–1 (déploiement), `alpha`, rotation en tours. */
		set: ({ open, alpha, turn }: { open: number; alpha: number; turn: number }) => {
			uniforms.uniforms.uOpen = open;
			uniforms.uniforms.uAlpha = alpha;
			uniforms.uniforms.uTime = turn;
			mesh.visible = alpha > 0.002 && open > 0.002;
		},
		/** `pixel` : taille d'un pixel d'écran, dans l'unité de `radius`. */
		reach: (radius: number, pixel: number) => {
			mesh.scale.set(radius);
			uniforms.uniforms.uPixel = pixel / radius;
		},
		tint: (hex: number, edge = 0xfff3dc) => {
			uniforms.uniforms.uTint = rgb(hex);
			uniforms.uniforms.uEdge = rgb(edge);
		},
		destroy: () => {
			mesh.destroy();
			geometry.destroy();
			shader.destroy();
		},
	};
};
