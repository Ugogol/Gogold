import { defaultFilterVert, Filter, GlProgram, UniformGroup } from 'pixi.js';

/**
 * FILET D'EAU DE LA JAUGE DE CHARGE — `ChargeMeter` (le nom `sap` est resté :
 * c'était d'abord un filet de nectar ; l'eau, qui fait fleurir, se lit mieux). Un filtre posé sur un
 * quadrilatère qui couvre l'écran, qui DESSINE (il ne lit pas l'entrée) :
 *
 *   filet    un filet de nectar qui part du Wild, suit un arc et s'engouffre
 *            dans le bouton ; dessiné en trois bandes franches (contour ambre
 *            sombre, corps doré, reflet clair) comme le reste du jeu, avec un
 *            courant qui défile dans le corps et une tête en goutte ;
 *   gerbe    à l'impact, des gouttes en larme jaillissent du cœur de la fleur,
 *            s'étirent puis se résorbent (rétrécissent : aucun fondu).
 *
 * Le trajet est une polyligne de `POINTS` points (dans le repère du conteneur),
 * parcourue de `tail` à `head` (0..1). Purement visuel.
 *
 * WebGL seulement, comme `shineFilter` et `multiplierFlameFilter` ; GLSL ES
 * 3.0 ; tableaux d'uniformes lus par boucle (compilation ES 1.0 possible).
 */

export const SAP_POINTS = 24;
export const SAP_BURSTS = 4;

const fragment = /* glsl */ `
in vec2 vTextureCoord;
out vec4 finalColor;

uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;

uniform float uTime;
uniform vec4 uQuad;
// x = tail, y = head (0..1), z = largeur du filet (unités), w = actif (>0).
uniform vec4 uStream;
uniform vec4 uPts[${SAP_POINTS}];
// x, y, t (0..1 ; négatif : aucune), taille.
uniform vec4 uBursts[${SAP_BURSTS}];

// Eau, en cartoon : contour bleu nuit, corps azur, profondeur plus soutenue,
// reflets presque blancs.
const vec3 OUTLINE = vec3(0.06, 0.2, 0.42);
const vec3 BODY = vec3(0.42, 0.84, 1.0);
const vec3 DEEP = vec3(0.16, 0.56, 0.92);
const vec3 LIGHT = vec3(0.93, 0.99, 1.0);

float hash(float n) { return fract(sin(n) * 43758.5453); }

// Distance au segment ab, et position (0..1) du point projeté.
vec2 segment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
    return vec2(length(p - a - ab * h), h);
}

// Couleur cartoon d'une forme : f = distance signée au bord (négative dedans),
// w = épaisseur ; contour sombre, corps, reflet décalé vers le haut.
vec4 toon(float f, float w, float stripe, float shade) {
    float aa = 0.9;
    float outline = 1.0 - smoothstep(-aa, aa, f);
    float body = 1.0 - smoothstep(-aa, aa, f + w * 0.28);
    float light = 1.0 - smoothstep(-aa, aa, f + w * 0.62 + shade * w * 0.5);
    vec3 mid = mix(DEEP, BODY, stripe);
    vec3 col = OUTLINE;
    col = mix(col, mid, body);
    col = mix(col, LIGHT, light);
    return vec4(col * outline, outline);
}

void main(void)
{
    vec2 uv = vTextureCoord / (uOutputFrame.zw * uInputSize.zw);
    vec2 p = uQuad.xy + uv * uQuad.zw;
    vec4 acc = vec4(0.0);

    // ── Filet de nectar ──
    if (uStream.w > 0.0) {
        float tail = uStream.x;
        float head = uStream.y;
        float width = uStream.z;
        float best = 1e9;
        float bestS = 0.0;
        vec2 prev = uPts[0].xy;
        for (int i = 1; i < ${SAP_POINTS}; i++) {
            vec2 cur = uPts[i].xy;
            vec2 d = segment(p, prev, cur);
            float s = (float(i - 1) + d.y) / float(${SAP_POINTS - 1});
            if (s >= tail && s <= head && d.x < best) {
                best = d.x;
                bestS = s;
            }
            prev = cur;
        }
        if (best < width * 2.0) {
            float span = max(head - tail, 1e-3);
            float k = (bestS - tail) / span;
            // Plus fin à la queue, plein vers la tête ; l'eau ONDULE : la largeur
            // gonfle et se resserre en vagues qui courent vers la fleur.
            float w = width * (0.35 + 0.65 * smoothstep(0.0, 0.6, k));
            w *= 1.0 + 0.2 * sin(bestS * 34.0 - uTime * 13.0);
            float stripe = 0.5 + 0.5 * sin(bestS * 46.0 - uTime * 14.0);
            vec4 c = toon(best - w, w, smoothstep(0.35, 0.65, stripe), 0.0);
            // Reflets qui filent dans le courant : de petits traits clairs.
            float glint = step(0.82, fract(bestS * 18.0 - uTime * 3.5)) * (1.0 - smoothstep(w * 0.15, w * 0.35, best));
            c.rgb = mix(c.rgb, LIGHT * c.a, glint * 0.9);
            acc = c + acc * (1.0 - c.a);
        }
        // Tête : une goutte un peu plus grosse, à l'avant du filet.
        if (head < 0.999) {
            float hi = head * float(${SAP_POINTS - 1});
            vec2 a = vec2(0.0);
            vec2 b = vec2(0.0);
            for (int i = 0; i < ${SAP_POINTS - 1}; i++) {
                if (float(i) <= hi && hi < float(i + 1)) {
                    a = uPts[i].xy;
                    b = uPts[i + 1].xy;
                }
            }
            vec2 dir = normalize(b - a + vec2(1e-4));
            vec2 tip = mix(a, b, fract(hi));
            vec2 q = p - tip;
            float along = dot(q, dir);
            float across = dot(q, vec2(-dir.y, dir.x));
            // Goutte : ronde à l'avant, effilée vers l'arrière.
            float r = width * 1.35;
            float taper = along < 0.0 ? r * (1.0 + along / (r * 3.2)) : r;
            float f = along < -r * 3.2 ? 1e3 : length(vec2(along < 0.0 ? 0.0 : along, across)) - max(taper, 0.0);
            vec4 c = toon(f, r, 1.0, 0.4);
            acc = c + acc * (1.0 - c.a);
        }
    }

    // ── Gerbes de gouttes ──
    for (int b = 0; b < ${SAP_BURSTS}; b++) {
        vec4 burst = uBursts[b];
        if (burst.z < 0.0) continue;
        float t = burst.z;
        float size = burst.w;
        vec2 q = p - burst.xy;
        float dist = length(q);
        if (dist > size * 1.6) continue;
        float n = 9.0;
        float ang = atan(q.y, q.x);
        float sector = floor((ang + 3.14159265) / 6.2831853 * n);
        float seed = sector + float(b) * 17.0;
        float a0 = (sector + 0.5) / n * 6.2831853 - 3.14159265 + (hash(seed) - 0.5) * 0.35;
        vec2 dir = vec2(cos(a0), sin(a0));
        // Chaque goutte part du cœur, file, s'étire puis se résorbe.
        float speed = 0.75 + 0.5 * hash(seed + 3.0);
        float travel = size * speed * (1.0 - pow(1.0 - t, 2.4));
        float r = size * (0.11 + 0.05 * hash(seed + 7.0)) * (1.0 - smoothstep(0.55, 1.0, t)) * smoothstep(0.0, 0.08, t);
        vec2 c0 = dir * travel;
        vec2 rel = q - c0;
        float along = dot(rel, dir);
        float across = dot(rel, vec2(-dir.y, dir.x));
        // Larme : tête ronde vers l'extérieur, traîne vers le cœur.
        float tailLen = r * (1.5 + 3.0 * (1.0 - t));
        // Au-delà du bout de la traîne : rien (sinon un filet d'un pixel reliait
        // chaque goutte au cœur).
        float taper = along < 0.0 ? r * (1.0 + along / tailLen) : r;
        float f = along < -tailLen ? 1e3 : length(vec2(along < 0.0 ? 0.0 : along, across)) - max(taper, 0.0);
        if (r > 0.5) {
            vec4 c = toon(f, r, 1.0, 0.3);
            acc = c + acc * (1.0 - c.a);
        }
    }

    finalColor = acc;
}
`;

export class SapFilter extends Filter {
	constructor() {
		const sapUniforms = new UniformGroup({
			uTime: { value: 0, type: 'f32' },
			uQuad: { value: new Float32Array(4), type: 'vec4<f32>' },
			uStream: { value: new Float32Array(4), type: 'vec4<f32>' },
			uPts: { value: new Float32Array(SAP_POINTS * 4), type: 'vec4<f32>', size: SAP_POINTS },
			uBursts: { value: new Float32Array(SAP_BURSTS * 4).fill(-1), type: 'vec4<f32>', size: SAP_BURSTS },
		});
		super({
			glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: 'bite-bloom-sap' }),
			resources: { sapUniforms },
			resolution: 'inherit',
			antialias: 'inherit',
		});
	}

	private get u() {
		return this.resources.sapUniforms.uniforms;
	}

	set time(value: number) {
		this.u.uTime = value;
	}

	setQuad(x: number, y: number, width: number, height: number) {
		(this.u.uQuad as Float32Array).set([x, y, width, height]);
	}

	/** Filet : points du trajet (repère du conteneur), portion visible, largeur. */
	setStream(points: { x: number; y: number }[] | null, tail = 0, head = 0, width = 0) {
		const stream = this.u.uStream as Float32Array;
		if (!points) {
			stream[3] = 0;
			return;
		}
		const pts = this.u.uPts as Float32Array;
		points.slice(0, SAP_POINTS).forEach((point, i) => {
			pts[i * 4] = point.x;
			pts[i * 4 + 1] = point.y;
		});
		stream.set([tail, head, width, 1]);
	}

	/** Gerbe `index` : centre, avancement (0..1, négatif : aucune), taille. */
	setBurst(index: number, x: number, y: number, t: number, size: number) {
		(this.u.uBursts as Float32Array).set([x, y, t, size], index * 4);
	}

	commit() {
		this.resources.sapUniforms.update();
	}
}
