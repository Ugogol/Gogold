import { defaultFilterVert, Filter, GlProgram, UniformGroup } from 'pixi.js';

import { SHINE } from './constants';

/**
 * REFLET — une bande de lumière qui balaie l'objet filtré en diagonale.
 *
 * La lumière est multipliée par l'alpha du dessin : elle ne déborde jamais de
 * sa silhouette (pas de rectangle lumineux autour d'un symbole détouré). Un
 * filtre plutôt qu'un sprite masqué : les symboles sont des maillages Spine
 * déformés, un masque devrait suivre chaque image de leur animation.
 *
 * WebGL seulement (`glProgram`) : le jeu force ce rendu (`InitialiseApplication`,
 * divergence documentée dans `docs/FRONTEND.md`).
 *
 * N'est posé sur un objet QUE pendant son passage : un filtre inactif coûterait
 * un rendu hors écran par image pour rien.
 */
const fragment = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
// Mêmes uniformes que le vertex shader : précision identique, sinon le lien échoue.
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
uniform float uProgress;
uniform float uWidth;
uniform float uStrength;
// Flash : éclaircit TOUT le dessin d'un coup (connexion), 0..1.
uniform float uFlash;
// Contour : progression 0..1 d'une lumière qui fait le tour du bord (< 0 : éteinte).
uniform float uOrbit;
uniform float uOrbitStrength;
uniform float uEdge;
uniform float uTail;

void main(void)
{
    vec4 color = texture(uTexture, vTextureCoord);
    // Position 0..1 dans le cadre de l'objet filtré.
    vec2 uv = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
    // Axe de balayage : du haut-gauche vers le bas-droite, légèrement incliné.
    float along = uv.x * 0.72 + uv.y * 0.28;
    float center = mix(-uWidth, 1.0 + uWidth, uProgress);
    float band = 1.0 - smoothstep(0.0, uWidth, abs(along - center));
    band *= band;
    // Couleurs prémultipliées : la lumière ajoutée est pondérée par l'alpha.
    // CONTOUR — angle autour du centre, 0 en HAUT AU MILIEU, croissant dans le
    // sens horaire (y écran vers le bas). La tête avance avec uOrbit, une
    // traîne s'éteint derrière elle ; seuls les pixels du BORD sont éclairés.
    float orbit = 0.0;
    if (uOrbit >= 0.0) {
        vec2 c = uv - 0.5;
        float t = fract(atan(c.x, -c.y) / 6.2831853 + 1.0);
        float behind = fract(uOrbit - t);
        float ahead = fract(t - uOrbit);
        float trail = behind <= uOrbit ? exp(-behind / uTail) : 0.0;
        float head = exp(-ahead * 30.0);
        float edge = smoothstep(uEdge, uEdge + 0.25, max(abs(c.x), abs(c.y)) * 2.0);
        float envelope = smoothstep(0.0, 0.04, uOrbit) * (1.0 - smoothstep(0.9, 1.0, uOrbit));
        orbit = max(trail, head) * edge * envelope * uOrbitStrength;
    }
    vec3 light = vec3(1.0, 0.96, 0.84) * (band * uStrength + uFlash * 0.55 + orbit) * color.a;
    finalColor = vec4(min(color.rgb + light, vec3(color.a)), color.a);
}
`;

export class ShineFilter extends Filter {
	constructor({ width, strength }: { width: number; strength: number }) {
		const shineUniforms = new UniformGroup({
			uProgress: { value: 0, type: 'f32' },
			uWidth: { value: width, type: 'f32' },
			uStrength: { value: strength, type: 'f32' },
			uFlash: { value: 0, type: 'f32' },
			uOrbit: { value: -1, type: 'f32' },
			uOrbitStrength: { value: SHINE.orbit.strength, type: 'f32' },
			uEdge: { value: SHINE.orbit.edge, type: 'f32' },
			uTail: { value: SHINE.orbit.tail, type: 'f32' },
		});
		super({
			glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: 'bite-bloom-shine' }),
			resources: { shineUniforms },
			// Résolution de l'écran : à 1, le symbole filtré deviendrait flou sur Retina.
			resolution: 'inherit',
			antialias: 'inherit',
		});
	}

	set progress(value: number) {
		this.resources.shineUniforms.uniforms.uProgress = value;
	}

	set flash(value: number) {
		this.resources.shineUniforms.uniforms.uFlash = value;
	}

	/** Progression du contour (0..1) ; négatif l'éteint. */
	set orbit(value: number) {
		this.resources.shineUniforms.uniforms.uOrbit = value;
	}
}
