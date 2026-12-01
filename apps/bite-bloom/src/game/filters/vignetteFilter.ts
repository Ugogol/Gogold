import { Filter, GlProgram, GpuProgram, defaultFilterVert } from 'pixi.js';

/**
 * Vignette — PROTOTYPE de filtre GLSL/WGSL écrit à la main.
 *
 * Il assombrit les bords de ce qu'il filtre, pour ramener l'œil vers la grille.
 * Son intérêt réel est autant de servir la composition que de matérialiser ce
 * qu'un shader maison coûte et rapporte dans ce projet.
 *
 * ── POURQUOI DEUX LANGAGES ─────────────────────────────────────────────────
 * `packages/pixi-svelte` initialise PIXI avec `preference: 'webgpu'`. Sur une
 * machine dont le navigateur expose un adaptateur WebGPU, c'est donc le
 * renderer WebGPU qui tourne, et un filtre livré avec le seul `glProgram`
 * n'est PAS une erreur : il est purement et simplement ignoré, la scène se
 * dessinant comme s'il n'existait pas. Aucun message, aucune exception.
 *
 * D'où les deux programmes ci-dessous, qui doivent rester équivalents. Modifier
 * l'un sans l'autre produit un jeu dont l'aspect dépend du GPU du joueur.
 *
 * ── SYNTAXE ────────────────────────────────────────────────────────────────
 * PIXI 8.8 attend du GLSL **ES 3.0** : `in` / `out`, `texture()`, et une sortie
 * déclarée (`finalColor`). Les exemples en `varying` / `texture2D` /
 * `gl_FragColor` que l'on trouve encore dans la documentation en ligne sont
 * ceux de la v7 et ne compilent pas ici. La référence sûre est le code des
 * filtres livrés dans `pixi.js/lib/filters/defaults`.
 *
 * ── ALPHA PRÉMULTIPLIÉ ─────────────────────────────────────────────────────
 * PIXI travaille en alpha prémultiplié. Assombrir en multipliant `rgb` est donc
 * correct tel quel. En revanche, tout shader qui touche à la TEINTE doit
 * d'abord diviser par l'alpha et remultiplier ensuite, comme le font
 * `colorMatrixFilter.frag` et `noise.frag`.
 */

/**
 * `vTextureCoord` ne parcourt pas 0→1 : il couvre la fraction de la texture
 * d'entrée qu'occupe la zone filtrée. On le renormalise avec les uniformes que
 * PIXI fournit d'office, sans quoi la vignette se décale dès que l'objet filtré
 * ne remplit pas exactement sa texture.
 */
const fragment = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;

// highp OBLIGATOIRE sur les uniformes partagés avec le vertex : en GLSL ES la
// précision par défaut est highp au vertex et mediump au fragment, et sans ce
// qualificateur le lien échoue sur "Precisions of uniform 'uInputSize' differ
// between VERTEX and FRAGMENT shaders". Voir displacement.frag, qui fait pareil.
// (Aucun backtick dans ces commentaires : ils fermeraient le template literal.)
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;

uniform float uRadius;
uniform float uSoftness;
uniform float uStrength;

void main(void)
{
    vec4 color = texture(uTexture, vTextureCoord);

    vec2 uv = vTextureCoord / (uOutputFrame.zw * uInputSize.zw);
    float d = distance(uv, vec2(0.5));
    float shade = 1.0 - smoothstep(uRadius, uRadius + uSoftness, d) * uStrength;

    finalColor = vec4(color.rgb * shade, color.a);
}
`;

const source = /* wgsl */ `
struct GlobalFilterUniforms {
  uInputSize:vec4<f32>,
  uInputPixel:vec4<f32>,
  uInputClamp:vec4<f32>,
  uOutputFrame:vec4<f32>,
  uGlobalFrame:vec4<f32>,
  uOutputTexture:vec4<f32>,
};

struct VignetteUniforms {
  uRadius:f32,
  uSoftness:f32,
  uStrength:f32,
};

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture: texture_2d<f32>;
@group(0) @binding(2) var uSampler: sampler;

@group(1) @binding(0) var<uniform> vignette: VignetteUniforms;

struct VSOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

fn filterVertexPosition(aPosition: vec2<f32>) -> vec4<f32>
{
    var position = aPosition * gfu.uOutputFrame.zw + gfu.uOutputFrame.xy;
    position.x = position.x * (2.0 / gfu.uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0 * gfu.uOutputTexture.z / gfu.uOutputTexture.y) - gfu.uOutputTexture.z;
    return vec4(position, 0.0, 1.0);
}

fn filterTextureCoord(aPosition: vec2<f32>) -> vec2<f32>
{
    return aPosition * (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
}

// LA VIRGULE APRES vec2<f32> EST OBLIGATOIRE, et ce n'est pas du style.
// PIXI n'analyse pas le WGSL : il extrait les attributs de vertex avec une
// expression reguliere qui exige une virgule, une espace ou une fin de chaine
// apres le type. Ecrit "aPosition: vec2<f32>)" - le type colle a la parenthese -
// la regex ne matche pas, aucun attribut n'est declare, le pipeline WebGPU est
// invalide et TOUT L'ECRAN DEVIENT NOIR. Le seul indice est un avertissement
// console : "Vertex attribute slot 0 ... is not present in the VertexState".
// C'est pour cette raison que les shaders livres passent la ligne apres la
// virgule ; voir alpha.wgsl.
@vertex
fn mainVertex(
  @location(0) aPosition: vec2<f32>,
) -> VSOutput
{
    return VSOutput(filterVertexPosition(aPosition), filterTextureCoord(aPosition));
}

@fragment
fn mainFragment(
  @location(0) uv: vec2<f32>,
) -> @location(0) vec4<f32>
{
    let color = textureSample(uTexture, uSampler, uv);

    let local = uv / (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
    let d = distance(local, vec2<f32>(0.5));
    let shade = 1.0 - smoothstep(vignette.uRadius, vignette.uRadius + vignette.uSoftness, d) * vignette.uStrength;

    return vec4<f32>(color.rgb * shade, color.a);
}
`;

export type VignetteOptions = {
	/** Distance depuis le centre, en fraction de la zone, où l'assombrissement commence. */
	radius: number;
	/** Largeur du dégradé. Plus elle est grande, plus le bord est fondu. */
	softness: number;
	/** Assombrissement maximal atteint sur les bords, de 0 à 1. */
	strength: number;
};

export const createVignetteFilter = ({ radius, softness, strength }: VignetteOptions) =>
	new Filter({
		glProgram: new GlProgram({ fragment, vertex: defaultFilterVert, name: 'gogold-vignette' }),
		gpuProgram: new GpuProgram({
			vertex: { source, entryPoint: 'mainVertex' },
			fragment: { source, entryPoint: 'mainFragment' },
			name: 'gogold-vignette',
		}),
		resources: {
			vignette: {
				uRadius: { value: radius, type: 'f32' },
				uSoftness: { value: softness, type: 'f32' },
				uStrength: { value: strength, type: 'f32' },
			},
		},
	});
