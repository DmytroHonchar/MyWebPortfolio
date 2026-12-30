import { modelBuffer, yieldPage } from './assets.js';
import * as THREE from 'three';
import { breeze, gale, wind } from './wind.js';

// The eight buildings, modelled in Blender (see art/houses.py). Soft shade and lamplight
// are baked into every point; brick, plaster, timber and tiles are painted by the shader.
let library = null;

export async function loadHouses(url) {
  if (library) return;
  const buffer = await modelBuffer(url);
  const length = new DataView(buffer).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  const start = 4 + length;
  const bytes = (at, count) => new Uint8Array(buffer, start + at, count);

  // Numbers are stored column by column as differences, low bytes before high bytes.
  function columns(at, count, width) {
    const raw = bytes(at, count * width * 2);
    const out = new Int16Array(count * width);
    for (let c = 0; c < width; c++) {
      let value = 0;
      for (let i = 0; i < count; i++) {
        const z = raw[c * count + i] | (raw[(width + c) * count + i] << 8);
        value += (z >>> 1) ^ -(z & 1);
        out[i * width + c] = value;
      }
    }
    return out;
  }
  function interleave(raw, count, width, Type) {
    const out = new Type(count * 4);
    for (let c = 0; c < width; c++) for (let i = 0; i < count; i++) out[i * 4 + c] = raw[c * count + i];
    return out;
  }
  const buildings = [];
  let slice = performance.now();
  for (const [shop, entry] of index.entries()) {
    const n = entry.points;
    const geometry = new THREE.BufferGeometry();
    const position = columns(entry.pos, n, 3);
    const spots = new Float32Array(n * 3);
    for (let i = 0; i < spots.length; i++) spots[i] = position[i] / 3000;
    geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
    for (const data of [bytes(entry.nor, n * 3), bytes(entry.look, n * 4)]) {
      for (let j = 1; j < data.length; j++) data[j] += data[j - 1];
    }
    const signed = new Int8Array(buffer, start + entry.nor, n * 3);
    geometry.setAttribute('normal', new THREE.BufferAttribute(interleave(signed, n, 3, Int8Array), 4, true));
    geometry.setAttribute('tone', new THREE.BufferAttribute(interleave(bytes(entry.tone, n * 3), n, 3, Uint8Array), 4, true));
    geometry.setAttribute('look', new THREE.BufferAttribute(interleave(bytes(entry.look, n * 4), n, 4, Uint8Array), 4));
    // The sleeping ginger cat in art/houses.py is the only painted mesh on
    // this patch of Mori's tiled roof. Tag it once in memory, leaving the asset intact.
    // 20 is free: art/houses.py uses 0 to 13, and 13 is the greenhouse glass.
    if (shop === 0) {
      const look = geometry.attributes.look;
      for (let i = 0; i < n; i++) {
        if (look.getX(i) !== 0) continue;
        const x = spots[3 * i], y = spots[3 * i + 1], z = spots[3 * i + 2];
        if (x > -0.48 && x < 0.15 && y > 3.4 && y < 3.8 && z > 0.21 && z < 0.69) look.setX(i, 20);
      }
    }
    geometry.setAttribute('print', new THREE.BufferAttribute(columns(entry.uv, n, 2), 2));
    const raw = bytes(entry.tri, entry.corners * 3);
    const corners = n < 65535 ? new Uint16Array(entry.corners) : new Uint32Array(entry.corners);
    let value = 0;
    for (let i = 0; i < entry.corners; i++) {
      const z = raw[i] | (raw[entry.corners + i] << 8) | (raw[2 * entry.corners + i] << 16);
      value += (z >>> 1) ^ -(z & 1);
      corners[i] = value;
    }
    geometry.setIndex(new THREE.BufferAttribute(corners, 1));
    geometry.computeBoundingSphere();
    buildings.push({ geometry, solid: entry.solid, corners: entry.corners });
    if (performance.now() - slice > 10) {
      await yieldPage();
      slice = performance.now();
    }
  }
  library = buildings;
}

const vertexShader = `
  attribute vec4 tone, look;
  uniform vec2 shelter;
  attribute vec2 print;
  varying vec3 vTone, vNormal, vSpot, vEye;
  varying vec2 vPrint, vBaked;
  flat varying float vKind;
  varying float vSeed;
  ${wind}
  void main() {
    vTone=pow(tone.rgb,vec3(2.2));
    vNormal=normal;
    vSpot=position;
    vPrint=print/500.;
    vBaked=look.yz/255.;
    vKind=look.x;
    vSeed=look.w/255.;
    if (vKind==20.) {
      // Ears up, reach forward, arch the back and settle. The tail uncurls last.
      float t=mod(breeze,18.);
      float run=shelter.x, bound=4.*run*(1.-run);
      float wake=mix(smoothstep(2.,3.1,t)-smoothstep(6.7,8.2,t),.28,run);
      float stretch=(smoothstep(3.4,4.9,t)-smoothstep(5.5,7.,t))*(1.-run);
      float head=1.-smoothstep(-.34,-.19,position.x);
      float back=smoothstep(-.3,-.09,position.x)*smoothstep(3.48,3.65,position.y);
      float tail=smoothstep(.54,.61,position.z);
      vSpot.y+=head*(.125*wake-.117*stretch)+back*(.099*stretch+.009*sin(breeze*2.3));
      vSpot.x-=head*.14*stretch;
      vSpot.y+=tail*.053*wake*(.5+.5*sin(t*4.));
      vSpot.z+=tail*.067*stretch;
      // One low leap, then tuck in by the round window. Stay out in
      // front of the flower boxes until the last part of the climb.
      float turn=shelter.y*2.72;
      mat2 yaw=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
      vec2 centre=vec2(-.15,.42);
      vSpot.x-=.11*head*bound;
      vSpot.xz=centre+yaw*(vSpot.xz-centre);
      vNormal.xz=yaw*normal.xz;
      vSpot.x-=run*1.76;
      float climb=smoothstep(.74,1.,run);
      vSpot.z-=.28*climb;
      vSpot.y+=.137*climb+bound*(.30+.06*head-.04*tail);
      vTone*=1.22;
    }
    vec4 world=modelMatrix*vec4(vSpot,1.);
    if (vKind==10.) {
      // Leaves flutter most at their tips; print.y is the distance from the stem.
      float force=gust(world.xyz), tip=min(vPrint.y,.5);
      float phase=dot(world.xyz,vec3(3.1,4.3,2.7));
      world.xyz+=force*(.010+.13*tip)*vec3(sin(breeze*1.5+phase),.45*sin(breeze*2.6+phase*1.7),sin(breeze*1.9+phase*1.3));
    }
    vEye=(vec4(cameraPosition-world.xyz,0.)*modelMatrix).xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;

const paintbox = `
  float hash(vec2 p) {
    vec3 p3=fract(p.xyx*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float wash(vec2 p) { return noise(p)*.55+noise(p*2.3+7.)*.3+noise(p*5.1+3.)*.15; }`;

const fragmentShader = `
  varying vec3 vTone, vNormal, vSpot, vEye;
  varying vec2 vPrint, vBaked;
  flat varying float vKind;
  varying float vSeed;
  uniform float dark, warm, power, wet;
  uniform vec3 above, below, key;
  ${paintbox}

  vec4 bricks(vec2 p) {
    // xyz: tint, w: mortar
    vec2 size=vec2(.215,.075);
    float row=floor(p.y/size.y);
    vec2 cell=vec2(p.x/size.x+.5*mod(row,2.)+.04*hash(vec2(row,3.)),p.y/size.y);
    vec2 f=abs(fract(cell)-.5);
    float wobble=.02*(noise(p*40.)-.5);
    float gap=max(smoothstep(.455,.485,f.x+wobble),smoothstep(.395,.455,f.y+wobble*2.));
    float h=hash(floor(cell)+17.);
    return vec4(mix(vec3(.66,.60,.62),vec3(1.30,1.16,1.05),h)*(.88+.24*noise(p*vec2(18.,42.))),gap);
  }

  // Dark glass with the sky in it.
  vec3 pane(vec2 p) {
    vec3 color=mix(vec3(.035,.075,.13),vec3(.13,.25,.36),smoothstep(.0,1.,p.y+.35*p.x));
    color+=vec3(.10,.15,.18)*smoothstep(.06,.0,abs(p.x-p.y*.45-.22))+vec3(.05,.08,.1)*smoothstep(.03,.0,abs(p.x-p.y*.45-.36));
    color=mix(color,color*vec3(1.6,1.5,1.4)+.02,.5*smoothstep(.16,.14,min(p.x,1.-p.x)));
    return color*above/vec3(.50,.66,.88);
  }

  void main() {
    vec3 n=normalize(vNormal), view=normalize(vEye);
    vec3 tone=vTone;
    float kind=floor(vKind+.5);
    vec2 p=vPrint;
    // Broad washes of colour, as if laid on with a wet brush.
    float blot=wash(vSpot.xy*1.35+vSpot.z*1.1);
    float gloss=0.;

    if (kind==8.) {
      // A lit window: warmest near the lamp, with drawn curtains.
      float r=length((p-vec2(.5,.66))*vec2(1.,.85));
      vec3 color=mix(vec3(1.02,.62,.25),vec3(.58,.235,.075),smoothstep(.05,.85,r))*mix(vec3(1.),vTone*1.5,.45);
      float drape=smoothstep(.17,.15,min(p.x,1.-p.x)+.02*sin(p.y*7.));
      color=mix(color,color*vec3(.86,.72,.56)*(.8+.3*sin(p.x*95.)),drape*.75);
      color*=(.90+.18*wash(p*4.))*mix(.80,1.,dark);
      // Each window is switched on in its own time. Until then it holds the sky.
      float on=smoothstep(vSeed*.8,vSeed*.8+.12,power);
      gl_FragColor=vec4(mix(pane(p),color,on),1.);
      #include <colorspace_fragment>
      return;
    }
    if (kind==9.) {
      gl_FragColor=vec4(pane(p),1.);
      #include <colorspace_fragment>
      return;
    }
    if (kind==12.) {
      // Lamplight through a thicket, painted loosely.
      float l=wash(p*vec2(3.2,3.6)), m=wash(p*vec2(9.,8.)+4.);
      vec3 color=mix(vec3(.025,.07,.04),vec3(.10,.19,.045),smoothstep(.25,.75,l));
      color=mix(color,vec3(.42,.32,.08),smoothstep(.55,.78,m)*.55);
      color*=above/vec3(.50,.66,.88)*.45+.55*power;
      for (float i=-2.;i<3.;i++) color+=power*vec3(.60,.31,.09)*exp(-4.*length((p-vec2(i*1.2,4.55))*vec2(1.,1.25)));
      gl_FragColor=vec4(color*mix(.85,1.,dark),1.);
      #include <colorspace_fragment>
      return;
    }

    if (kind==0.) tone*=.88+.24*wash(p*6.+vSeed*20.);
    else if (kind==1.) {
      vec4 b=bricks(p);
      tone=mix(tone*b.rgb,vec3(.36,.30,.25)*(.7+.4*blot),b.w*.8);
      tone*=mix(1.,.62,smoothstep(.62,.85,blot)*.6);
    } else if (kind==2.) {
      float g=noise(vec2(p.x*2.4,p.y*38.)+vSeed*50.)*.6+noise(vec2(p.x*8.,p.y*110.)+vSeed*9.)*.4;
      tone*=.62+.68*g;
      tone=mix(tone,tone*1.5+.012,smoothstep(.68,.86,noise(vec2(p.x*1.3,p.y*24.)+vSeed*31.))*.45);
    } else if (kind==3.) {
      tone*=.84+.28*wash(p*2.6)+.07*noise(p*60.);
      // Rain marks under ledges.
      tone*=1.-.20*smoothstep(.5,.9,noise(vec2(p.x*9.,p.y*.8)))*smoothstep(.25,.95,1.-vBaked.x+.35);
      if (vSeed>.9) {
        // Plaster worn down to the brick.
        float worn=wash(p*vec2(1.5,1.9)+11.)+.10*noise(p*16.);
        vec4 b=bricks(p);
        vec3 under=mix(vec3(.34,.125,.07)*b.rgb,vec3(.33,.26,.2),b.w*.8);
        tone=mix(tone,tone*.62,smoothstep(.600,.622,worn));
        tone=mix(tone,under,smoothstep(.622,.632,worn));
      }
    } else if (kind==4.) {
      tone*=.80+.34*noise(p*vec2(26.,9.)+vSeed*60.);
      tone=mix(tone,tone*vec3(.78,.88,.62),smoothstep(.56,.78,blot)*.75);
    } else if (kind==5.) {
      tone*=.86+.26*wash(p*5.+vSeed*30.);
      tone=mix(tone,tone*vec3(.74,.72,.62),smoothstep(.55,.8,blot)*.6);
    } else if (kind==6.) {
      float bend=.05*sin(p.x*3.+p.y*2.);
      float straw=noise(vec2((p.x+bend)*70.,p.y*5.))*.55+noise(vec2((p.x-bend)*150.,p.y*11.)+5.)*.45;
      tone*=.50+.95*straw;
      // Courses, trimmed each few hands.
      float course=fract(p.y*2.1+.12*sin(p.x*1.7)+.1*noise(p*3.));
      tone*=1.-.30*smoothstep(.16,.0,course);
    } else if (kind==7.) {
      float streak=noise(vec2(p.x*14.+vSeed*20.,p.y*1.6));
      tone*=.74+.5*streak;
      gloss=.5;
    } else if (kind==10.) {
      tone*=.80+.35*noise(vSpot.xy*14.);
    } else if (kind==11.) {
      float row=p.y/.135;
      float b=hash(vec2(floor(row),4.));
      float g=noise(vec2(p.x*2.+b*40.,p.y*46.))*.6+noise(vec2(p.x*9.,p.y*140.)+b*7.)*.4;
      float f=fract(row);
      tone*=(.66+.55*g)*(.80+.35*b)*mix(.46,1.,smoothstep(.0,.13,f))*(1.+.18*smoothstep(.85,1.,f));
    }
    // Colour drifts a little warmer and cooler across every wall.
    tone*=mix(vec3(.86,.90,.99),vec3(1.10,1.03,.94),blot);

    float ao=vBaked.x;
    // Sky from above, bounce from the wet street, and one key light in two soft tones.
    vec3 sky=above;
    vec3 light=mix(below,sky,n.y*.5+.5)*(.22+.95*ao*ao);
    // The edge between light and shade is broken up like dry brushwork.
    float brush=(noise(p*vec2(9.,22.)+vSeed*40.)-.5)*.5+(wash(vSpot.xy*6.+vSpot.z*5.)-.5)*.6;
    float facing=dot(n,normalize(vec3(-.46,.58,.67)))*(.45+.55*ao)+brush*.16;
    light+=key*(.62*smoothstep(.30,.40,facing)+.38*smoothstep(.56,.64,facing))*(.35+.65*ao);
    // Baked lamplight, in soft steps.
    float w=vBaked.y*1.6*power;
    float flat_=w*5.+brush*.9, base=floor(flat_);
    float stepped=mix(w,(base+smoothstep(.35,.65,flat_-base))/5.,.62);
    light+=vec3(1.42,.80,.36)*stepped*warm;
    // A cool edge against the evening sky.
    float rim=pow(1.-max(dot(n,view),0.),3.);
    light+=sky*rim*.45*ao*max(n.y+.4,0.);
    vec3 color=tone*light;
    // Rain leaves a sheen on roofs and sills.
    color+=sky*wet*.16*smoothstep(.25,.8,n.y)*ao*(.35+rim+.5*smoothstep(.55,.75,wash(p*7.+vSeed*9.)));
    if (gloss>0.) color+=(sky*.35+vec3(1.,.6,.3)*stepped*.8)*pow(max(dot(reflect(-view,n),normalize(vec3(-.3,.6,.75))),0.),12.)*gloss;
    if (kind==10.) color+=tone*vec3(1.0,.85,.35)*stepped*.35;
    // Shadows lean to blue, as gouache does.
    float lum=dot(color,vec3(.3,.59,.11));
    color=mix(color,color*vec3(.80,.92,1.28),smoothstep(.10,.0,lum)*.6);
    color=color/(1.+.18*color);
    // Clean, slightly richer pigment.
    color=max(mix(vec3(dot(color,vec3(.3,.59,.11))),color,1.08),0.);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

const glassShader = `
  varying vec3 vTone, vNormal, vSpot, vEye;
  varying vec2 vPrint, vBaked;
  flat varying float vKind;
  varying float vSeed;
  uniform float dark, warm, power, wet;
  uniform vec3 above, below, key;
  ${paintbox}
  void main() {
    vec3 n=normalize(vNormal), view=normalize(vEye);
    float edge=pow(1.-abs(dot(n,view)),2.);
    float slant=vSpot.x*.75+vSpot.y;
    float glint=smoothstep(.10,.0,abs(fract(slant*.42)-.5)-.05)*.5+smoothstep(.03,.0,abs(fract(slant*.42+.18)-.5))*.35;
    vec3 color=above*vec3(.60,.73,.66)*(.03+.13*edge+.20*glint*(.6+.6*wash(vSpot.xy*3.)));
    color+=vec3(.35,.20,.07)*vBaked.y*.10*power;
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

export function buildHouses(scene, { dark, warm, wet, above, below, key, shelter }) {
  // Each building has its own switch for its lamps.
  return (index, matrix, power) => {
    const uniforms = { dark, warm, wet, above, below, key, power, breeze, gale, shelter };
    const solid = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: THREE.DoubleSide });
    const clear = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: glassShader,
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const { geometry, solid: split, corners } = library[index];
    geometry.clearGroups();
    geometry.addGroup(0, split, 0);
    if (corners > split) geometry.addGroup(split, corners - split, 1);
    const mesh = new THREE.Mesh(geometry, corners > split ? [solid, clear] : solid);
    mesh.applyMatrix4(matrix);
    scene.add(mesh);
    return mesh;
  };
}
