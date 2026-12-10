import { defaultFilterVert, Filter, GlProgram, UniformGroup } from 'pixi.js';

/**
 * REFLET des symboles gagnants : deux bandes de lumière à bord net (une large,
 * une fine, comme un coup de pinceau) qui traversent le plateau une fois. Posé
 * sur le conteneur des SEULS symboles animés (`Board.svelte`) : leur alpha est
 * le masque, la lumière ne déborde jamais de leur dessin et suit la déformation
 * du Spine. Une seule passe pour tous, retirée aussitôt le passage fini.
 *
 * Même pattern que `ShineFilter` de BITE BLOOM ; la bande y est floue et large,
 * ici elle est franche, dans le trait de la scène.
 */
const fragment = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
uniform float uProgress;
uniform float uStrength;

float band(float d, float w) { return 1.0 - smoothstep(w * 0.8, w, abs(d)); }

void main(void)
{
    vec4 color = texture(uTexture, vTextureCoord);
    vec2 uv = vTextureCoord * uInputSize.xy / uOutputFrame.zw;
    float along = uv.x * 0.8 + uv.y * 0.2;
    float center = mix(-0.2, 1.2, uProgress);
    float light = max(band(along - center, 0.055), 0.75 * band(along - center + 0.085, 0.014));
    // Les lueurs additives (alpha partiel) ne sont pas éclairées : seul le dessin.
    float ink = smoothstep(0.85, 1.0, color.a);
    vec3 lit = color.rgb + (vec3(1.0, 0.95, 0.84) - color.rgb) * light * uStrength * ink;
    finalColor = vec4(lit, color.a);
}
`;

export class SheenFilter extends Filter {
	constructor(strength: number) {
		const sheenUniforms = new UniformGroup({
			uProgress: { value: 0, type: 'f32' },
			uStrength: { value: strength, type: 'f32' },
		});
		super({
			glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: 'eye-see-you-sheen' }),
			resources: { sheenUniforms },
			resolution: 'inherit',
			antialias: 'inherit',
		});
	}

	set progress(value: number) {
		this.resources.sheenUniforms.uniforms.uProgress = value;
	}
}
