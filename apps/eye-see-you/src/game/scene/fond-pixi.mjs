import {Mesh,MeshGeometry,Shader,UniformGroup} from 'pixi.js';
import {paletteGLSL,paletteReader} from './material.mjs';

// PixiJS 8 WebGL. texture is the standalone opaque, non-sRGB fond-matiere.webp.
// GOGOLD : `read` optionnel — lecteur des douze valeurs de palette. Le jeu passe
// celui de la phase 2 (`createPhaseTwoPaletteReader`, Graphite et Éclipse en
// plus des quatre palettes) ; absent, le lecteur livré (README.md).
export function createPowerBackdrop(texture,palettes,skeleton,read=paletteReader(skeleton,palettes)){
  const uniforms=new UniformGroup({
    uRed:{value:new Float32Array(4),type:'vec4<f32>'},
    uGreen:{value:new Float32Array(4),type:'vec4<f32>'},
    uBlue:{value:new Float32Array(4),type:'vec4<f32>'}
  });
  const shader=Shader.from({
    gl:{
      vertex:`in vec2 aPosition;
        in vec2 aUV;
        out vec2 vUV;
        uniform mat3 uProjectionMatrix;
        uniform mat3 uWorldTransformMatrix;
        uniform mat3 uTransformMatrix;
        void main(){
          vec3 point=uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.0);
          gl_Position=vec4(point.xy,0.0,1.0);
          vUV=aUV;
        }`,
      fragment:`precision highp float;
        in vec2 vUV;
        uniform sampler2D uMaterial;
        uniform vec4 uRed;
        uniform vec4 uGreen;
        uniform vec4 uBlue;
        uniform vec4 uWorldColorAlpha;
        uniform vec4 uColor;
        ${paletteGLSL}
        void main(){
          vec3 rgb=palette(texture2D(uMaterial,vUV).rgb,uRed,uGreen,uBlue);
          gl_FragColor=vec4(rgb,1.0)*uWorldColorAlpha*uColor;
        }`
    },resources:{uMaterial:texture.source,paletteUniforms:uniforms}
  });
  const geometry=new MeshGeometry({
    positions:new Float32Array([0,0,1670,0,1670,932,0,932]),
    uvs:new Float32Array([0,0,1,0,1,1,0,1]),
    indices:new Uint32Array([0,1,2,0,2,3])
  });
  const mesh=new Mesh({geometry,shader,texture});
  function update(){
    const m=read();if(!m)return;
    const u=uniforms.uniforms;
    u.uRed.set(m.subarray(0,4));u.uGreen.set(m.subarray(4,8));u.uBlue.set(m.subarray(8,12));
    uniforms.update();
  }
  update();
  function destroy(){mesh.destroy();shader.destroy();geometry.destroy();}
  return {mesh,update,destroy};
}
