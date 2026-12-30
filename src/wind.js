// One breeze for the whole street. Gusts roll along it, so the curtains, trees,
// vines and clouds all stir together.
export const breeze = { value: 0 };
// How hard it blows: 1 on a calm day, more in the rain.
export const gale = { value: 1 };

export const wind = `
  uniform float breeze, gale;
  float gust(vec3 p) {
    float roll=sin(breeze*.55-p.x*.21+p.z*.16)+.6*sin(breeze*.23+p.x*.09+p.z*.12+1.7);
    return (.55+.28*roll)*gale;
  }`;

// Cloth hung from its top edge. Its shape needs a "hang" attribute: 0 at the rail, 1 at the hem.
export function hangInWind(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { breeze, gale });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float hang;\nvarying float vFold;' + wind)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 spot=(modelMatrix*vec4(position,1.)).xyz;
        float force=gust(spot)*hang*hang;
        float along=position.x*7.+(modelMatrix[3].x-modelMatrix[3].z)*2.3;
        float ripple=sin(along+hang*2.6-breeze*2.1), flutter=sin(along*1.9+hang*4.-breeze*3.7);
        transformed.z+=force*(.15+.085*ripple+.03*flutter);
        transformed.x+=force*(.040*sin(breeze*1.3+along*.25)+.010*flutter);
        transformed.y+=force*(.035+.026*ripple+.008*flutter);
        vFold=(cos(along+hang*2.6-breeze*2.1)*.30+cos(along*1.9+hang*4.-breeze*3.7)*.11)*force;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFold;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=1.+vFold;');
  };
}

// Painted trees and shrubs: the trunk holds still while the crown leans and its leaves shiver.
// Four plants share one picture, so each stays inside its own quarter.
export function rustle(material, arrival) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { breeze, gale, arrival });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoot=modelMatrix[3].xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoot; uniform float arrival;' + wind)
      .replace(
        '#include <map_fragment>',
        `if (arrival < 1. && arrival <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))))) discard;
        vec2 quarter=floor(vMapUv*2.), leaf=fract(vMapUv*2.);
        float phase=vRoot.x*1.7+vRoot.z*2.3, high=leaf.y*leaf.y*gust(vRoot);
        vec2 stir=vec2(.0066*sin(breeze*1.15+phase+leaf.y*1.4)+.0021*sin(breeze*2.9+phase+leaf.x*21.+leaf.y*13.),
                       .0012*sin(breeze*2.3+phase+leaf.x*17.-leaf.y*9.))*high;
        vec4 painted=texture2D(map,clamp(vMapUv+stir,(quarter+.004)*.5,(quarter+.996)*.5));
        diffuseColor*=painted;`,
      );
  };
}
