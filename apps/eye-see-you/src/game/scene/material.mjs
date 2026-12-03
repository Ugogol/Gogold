// The eye controller stores the compositing alphas of four ordered palette slots.
// Recover their visible weights, then mix twelve numbers once per transition frame.
const names=['violet','menthe','corail','bleu_or'];
export function paletteReader(skeleton,palettes){
  const slots=names.map(n=>skeleton.findSlot('fond_'+n));
  if(slots.some(s=>!s))throw Error('Missing palette control slot.');
  const rows=names.map(k=>palettes[k].flat()),last=new Float64Array(4).fill(-1);
  const values=new Float32Array(12);
  return function update(){
    let remain=1,changed=false;
    for(let i=3;i>=0;i--){
      const weight=i===0?remain:remain*slots[i].color.a;
      if(Math.abs(last[i]-weight)>1e-7){last[i]=weight;changed=true;}
      remain-=weight;
    }
    if(!changed)return null;
    values.fill(0);
    for(let k=0;k<4;k++)for(let n=0;n<12;n++)values[n]+=rows[k][n]*last[k];
    return values;
  };
}
export const paletteGLSL=`
vec3 palette(vec3 material, vec4 red, vec4 green, vec4 blue) {
    vec4 p = vec4(material, 1.0);
    return clamp(vec3(dot(p, red), dot(p, green), dot(p, blue)), 0.0, 1.0);
}`;
