import * as T from '../../vendor/three.module.js';

const clamp=T.MathUtils.clamp;
const COAT_MATERIALS=new Set(['Coat','Fur','Hair']);
const VARYING='varying vec3 vCompanionCoat;';

const DIRT_UNIFORMS=`
${VARYING}
uniform vec3 companionDirt;
uniform vec3 companionDustColor;
uniform vec3 companionMudColor;
uniform vec3 companionStainColor;

float companionPatch(vec3 p) {
 return .5 + .21 * sin(dot(p, vec3(9.7, 18.2, 28.5)))
           + .17 * sin(dot(p, vec3(23.1, -12.7, 14.2)))
           + .11 * sin(dot(p, vec3(-31.2, 19.1, 39.4)));
}
`;

const DIRT_BLEND=`
if (max(companionDirt.x, max(companionDirt.y, companionDirt.z)) > .001) {
 vec3 fur = vCompanionCoat;
 float pattern = companionPatch(fur);
 float fine = companionPatch(fur * 3.65);
 float face = smoothstep(.73, .94, fur.z) * smoothstep(.48, .74, fur.y);
 float mask = 1. - face * .98;
 float dust = (.12 + .72 * smoothstep(.36, .74, pattern + fine * .095))
             * mix(.7, 1., smoothstep(.25, .6, fur.y));
 float legs = 1. - smoothstep(.13, .39, fur.y);
 float splashes = smoothstep(.48, .73, pattern + fine * .09);
 float mud = legs * (.46 + .54 * splashes)
             + (1. - legs) * smoothstep(.64, .81, pattern) * (1. - smoothstep(.43, .73, fur.y)) * .45;
 vec2 flank = vec2(fur.z + (fur.x - .5) * .15, fur.y);
 float flankPatch = max(1. - smoothstep(.046, .145, length((flank - vec2(.50, .58)) * vec2(1., .82))),
                        1. - smoothstep(.035, .111, length(flank - vec2(.23, .42))));
 float stains = smoothstep(.14, .68, flankPatch * (.51 + pattern * .53) + fine * .08);
 diffuseColor.rgb = mix(diffuseColor.rgb, companionDustColor, dust * companionDirt.x * .64 * mask);
 diffuseColor.rgb = mix(diffuseColor.rgb, companionMudColor, mud * companionDirt.y * .83 * mask);
 diffuseColor.rgb = mix(diffuseColor.rgb, companionStainColor, stains * companionDirt.z * .72 * mask);
}
`;

export function coatDirtLevels(pet){
 const hygiene=clamp(pet.needs.wash/Math.max(1,pet.profile?.coatCleanAt??85)*85,0,100);
 return [
  1-T.MathUtils.smoothstep(hygiene,35,82),
  1-T.MathUtils.smoothstep(hygiene,11,57),
  1-T.MathUtils.smoothstep(hygiene,0,34)
 ];
}

export function prepareCoatDirt(model){
 const coats=[],bounds=new T.Box3();
 model.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.material?.isMeshStandardMaterial||!COAT_MATERIALS.has(mesh.material.name))return;
  mesh.geometry.computeBoundingBox();bounds.union(mesh.geometry.boundingBox);coats.push(mesh);
 });
 if(!coats.length)return null;
 const size=bounds.getSize(new T.Vector3());
 const origin={value:bounds.min.clone()};
 const span={value:size.set(Math.max(size.x,.001),Math.max(size.y,.001),Math.max(size.z,.001))};
 const level={value:new T.Vector3()};
 const dust={value:new T.Color('#bda887')},mud={value:new T.Color('#5b3e31')},stain={value:new T.Color('#754c39')};
 for(const mesh of coats){
  const original=mesh.material,material=original.clone();
  material.onBeforeCompile=(shader,renderer)=>{
   original.onBeforeCompile(shader,renderer);
   Object.assign(shader.uniforms,{
    companionDirt:level,companionCoatOrigin:origin,companionCoatSpan:span,
    companionDustColor:dust,companionMudColor:mud,companionStainColor:stain
   });
   shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\n'+VARYING+'\nuniform vec3 companionCoatOrigin;\nuniform vec3 companionCoatSpan;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvCompanionCoat = (position - companionCoatOrigin) / companionCoatSpan;');
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>','#include <common>\n'+DIRT_UNIFORMS)
    .replace('#include <color_fragment>','#include <color_fragment>\n'+DIRT_BLEND);
  };
  material.customProgramCacheKey=()=>original.customProgramCacheKey()+':coat-dirt';
  mesh.material=material;
 }
 return level;
}

export function applyCoatDirt(rig,progress=0){
 if(!rig?.dirtUniform||!rig.dirtLevels)return;
 const [dust,mud,stains]=rig.dirtLevels;
 // Brushing lifts the dust first. Rinsing clears mud and the remaining stains.
 const residue=(start,end)=>1-T.MathUtils.smoothstep(progress,start,end);
 rig.dirtUniform.value.set(dust*residue(0,.63),mud*residue(.17,.95),stains*residue(.36,1));
}
