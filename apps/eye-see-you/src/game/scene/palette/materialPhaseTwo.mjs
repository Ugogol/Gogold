export const paletteOrder = Object.freeze(['violet','bonus','eclipse','menthe','corail','bleu_or']);
const clamp = x => Math.max(0, Math.min(1, x));
export const paletteGLSL = `
vec3 palette(vec3 material, vec4 red, vec4 green, vec4 blue) {
    vec4 p = vec4(material, 1.0);
    return clamp(vec3(dot(p, red), dot(p, green), dot(p, blue)), 0.0, 1.0);
}`;

// Uses the same front-to-back coverage as the existing renderer.
export function createPaletteWeights(skeleton) {
  const slots = paletteOrder.map(name=>skeleton.findSlot('fond_'+name));
  const result = new Float64Array(slots.length);
  return function weights() {
    let remain=1;
    for(let i=slots.length-1;i>0;i--) {
      const amount=remain*clamp(slots[i]?.color.a??0);
      result[i]=amount;remain-=amount;
    }
    result[0]=remain;
    return result;
  };
}
export function createPhaseTwoPaletteReader(skeleton, palettes) {
  const read=createPaletteWeights(skeleton);
  // Bonus artwork uses the separately approved graphite matrix if installed.
  const matrix=paletteOrder.map(name=>{
    const row=(name==='bonus'?(palettes.bonus??palettes.violet):palettes[name])?.flat();
    if(row?.length!==12||!row.every(Number.isFinite))throw Error('Missing palette matrix: '+name);
    return row;
  });
  const result=new Float32Array(12),previous=new Float64Array(6).fill(NaN);
  return function readPalette() {
    const w=read();
    let changed=false;
    for(let i=0;i<6;i++) {
      if (!(Math.abs(w[i]-previous[i])<1e-8))changed=true;
      previous[i]=w[i];
    }
    if(!changed)return null;
    result.fill(0);
    for(let i=0;i<6;i++) for(let k=0;k<12;k++) result[k]+=w[i]*matrix[i][k];
    return result;
  };
}
