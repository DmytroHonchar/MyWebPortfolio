import * as THREE from 'three';
import { facePaint } from './faces.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A room is a slightly tapered box behind each shopfront. Its furniture is drawn
// as instances of a few shapes, lit by the room's own lamps.
export const floorY = 0.23;
export const roomDepth = 4;
const frontHalf = 2.98;
const backHalf = 2.34;
const cant = Math.atan((frontHalf - backHalf) / roomDepth);
const indoorLamps = 5;
const lampLimit = 7;
const coverSpan = 13;
const coverTop = 2.93;

const turned = (points, segments = 18) =>
  new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );

// One curved petal along +X, visible from both sides.
function petal(length, width, { lift = 0.3, cup = 0.25, point = 0.6 }) {
  const across = 4;
  const along = 5;
  const position = [];
  const index = [];
  for (let i = 0; i <= along; i++) {
    const t = i / along;
    const half = width * Math.sin(Math.PI * Math.min(0.985, 0.08 + 0.92 * t)) ** point * (0.55 + 0.45 * t);
    for (let j = 0; j <= across; j++) {
      const s = (j / across) * 2 - 1;
      position.push(t * length, lift * t * t + cup * width * s * s, s * half);
    }
  }
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const front = new THREE.BufferGeometry();
  front.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  front.setAttribute('uv', new THREE.Float32BufferAttribute((position.length / 3) * 2, 2));
  front.setIndex(index);
  front.computeVertexNormals();
  const back = front.clone();
  back.setIndex([...index].reverse());
  back.computeVertexNormals();
  return mergeGeometries([front, back]);
}

function petals(count, length, width, shape, tilt, turn = 0, y = 0) {
  return Array.from({ length: count }, (_, i) =>
    petal(length, width, shape)
      .rotateZ(tilt)
      .rotateY((i * 2 * Math.PI) / count + turn)
      .translate(0, y, 0),
  );
}

// Four flat round petals, seen only from outside the flower head.
function floret() {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const disc = new THREE.CircleGeometry(0.56, 8).rotateX(-Math.PI / 2);
    disc.translate(0.52, 0, 0).rotateZ(0.16).rotateY((i * Math.PI) / 2);
    parts.push(disc);
  }
  return mergeGeometries(parts);
}

const boxShape = new THREE.BoxGeometry();
boxShape.setAttribute('sharp', new THREE.Float32BufferAttribute(new Array(24).fill(1), 1));

// Turned shapes stand on y=0 with a radius and height of one.
export const shapes = {
  box: boxShape,
  plane: new THREE.PlaneGeometry(1, 1),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 18).translate(0, 0.5, 0),
  rod: new THREE.CylinderGeometry(1, 1, 1, 8),
  ball: new THREE.SphereGeometry(1, 18, 13),
  bead: new THREE.OctahedronGeometry(1, 1),
  ring: new THREE.TorusGeometry(1, 0.09, 7, 26),
  arch: new THREE.TorusGeometry(1, 0.07, 7, 18, Math.PI),
  loaf: new THREE.CapsuleGeometry(0.5, 1, 6, 12),
  leaf: petal(2, 0.36, { lift: -0.5, cup: 0.5, point: 0.9 }).rotateZ(Math.PI / 2),
  floret: floret(),
  bloom: mergeGeometries([
    ...petals(7, 1, 0.42, { lift: 0.12, cup: 0.5, point: 0.45 }, 0.22),
    ...petals(6, 0.8, 0.38, { lift: 0.16, cup: 0.6, point: 0.45 }, 0.66, 0.4, 0.03),
    ...petals(5, 0.6, 0.32, { lift: 0.1, cup: 0.7, point: 0.45 }, 1.08, 0.2, 0.05),
    ...petals(3, 0.5, 0.26, { lift: 0.05, cup: 0.8, point: 0.5 }, 1.4, 0.7, 0.06),
  ]),
  lily: mergeGeometries(petals(6, 1.25, 0.25, { lift: -0.35, cup: 0.8, point: 0.85 }, 0.8)),
  cup: turned([[0, 0], [0.5, 0], [0.56, 0.08], [0.82, 0.36], [0.97, 0.8], [1, 1], [0.9, 1], [0.84, 0.75], [0.55, 0.25], [0, 0.2]]),
  plate: turned([[0, 0], [0.55, 0], [0.62, 0.35], [1, 0.9], [0.97, 1], [0.6, 0.6], [0, 0.55]]),
  jar: turned([[0, 0], [0.9, 0], [1, 0.05], [1, 0.76], [0.74, 0.88], [0.74, 1], [0, 1]]),
  bottle: turned([[0, 0], [0.95, 0], [1, 0.04], [1, 0.52], [0.86, 0.64], [0.36, 0.76], [0.34, 0.95], [0.44, 0.96], [0.44, 1], [0, 1]]),
  vase: turned([[0, 0], [0.5, 0], [0.62, 0.08], [0.95, 0.4], [1, 0.57], [0.8, 0.77], [0.5, 0.88], [0.64, 1], [0.52, 1], [0.4, 0.88], [0, 0.8]]),
  bucket: turned([[0, 0], [0.7, 0], [0.76, 0.04], [0.96, 0.88], [1.05, 0.9], [1.05, 1], [0.93, 1], [0.9, 0.9], [0, 0.86]]),
  bowl: turned([[0, 0], [0.42, 0], [0.42, 0.13], [0.78, 0.42], [1, 0.95], [1, 1], [0.93, 1], [0.7, 0.5], [0, 0.32]]),
  shade: turned([[1, 0], [1.02, 0.05], [0.9, 0.3], [0.58, 0.62], [0.24, 0.84], [0.15, 1], [0, 1]], 24),
  drum: turned([[1, 0], [0.68, 1]], 24),
  sack: turned([[0, 0], [0.86, 0], [1, 0.14], [0.98, 0.5], [0.84, 0.78], [0.78, 0.9], [0.98, 0.97], [0.94, 1.01], [0.74, 0.97], [0, 0.93]]),
  cap: new THREE.SphereGeometry(1, 18, 9, 0, 2 * Math.PI, 0, Math.PI * 0.52),
  cone: new THREE.CylinderGeometry(0.02, 1, 1, 18).translate(0, 0.5, 0),
  dome: turned([[1, 0], [1, 0.45], [0.92, 0.7], [0.7, 0.9], [0.35, 0.99], [0, 1]]),
  pot: turned([[0, 0], [1, 0], [0.97, 0.1], [0.62, 0.82], [0.5, 0.9], [0.28, 0.95], [0.08, 0.98], [0.1, 1.06], [0, 1.08]]),
  funnel: turned([[0.12, 0], [0.14, 0.2], [1, 0.95], [1, 1], [0.9, 1], [0, 0.4]]),
};

// Finishes: kind selects a painted pattern in the shader.
export const plain = {};
export const wood = { kind: 1 };
export const spine = { kind: 2 };
export const tiles = { kind: 3, gloss: 0.5 };
export const plaster = { kind: 4 };
export const planks = { kind: 5 };
export const woven = { kind: 6 };
export const bread = { kind: 7 };
export const china = { gloss: 0.55 };
export const enamel = { gloss: 0.35 };
export const floral = { kind: 8, gloss: 0.08 };
export const mirror = { kind: 9, gloss: 0.5 };
export const metal = { metal: 1, gloss: 0.9 };
export const leather = { kind: 4, gloss: 0.28 };
export const glow = { glow: 1 };
export const glass = { clear: true };

const boneCount = 41;
const vertexShader = `
  attribute vec4 surface;
  #ifdef PERSON
  attribute vec4 tone, joints, weights;
  uniform mat4 bones[${boneCount}];
  #else
  attribute vec4 crop;
  attribute float sharp;
  attribute float seed;
  #endif
  varying float vShade;
  varying vec3 vRoom, vWorld, vNormalRoom, vBody, vEye, vTone;
  varying vec2 vPrint;
  flat varying vec3 vSize, vFace;
  flat varying vec4 vSurface;
  flat varying float vSharp, vSeed, vPrinted;
  uniform vec3 eye;
  void main() {
    #ifdef PERSON
    #ifdef OUTLINE
    // The pen line: the same shape a hair larger, seen from the back.
    float grow=clamp(length(eye-bones[0][3].xyz)*.00062,.0011,.0052);
    #else
    float grow=0.;
    #endif
    mat4 m=bones[int(joints.x)]*weights.x+bones[int(joints.y)]*weights.y+bones[int(joints.z)]*weights.z+bones[int(joints.w)]*weights.w;
    vec3 body=position.xyz/16000.;
    vec4 p=m*vec4(body,1.);
    p.xyz+=normalize(mat3(m)*normal+1e-6)*grow;
    // Faces are shaded as one soft form, the way animators paint them.
    vec3 around=normalize((body-vec3(0.,1.52,-.02))*vec3(1.,.75,1.));
    float flesh=step(9.5,surface.x)*step(surface.x,10.5)*smoothstep(1.40,1.44,body.y);
    float hair=step(13.5,surface.x)*step(surface.x,14.5);
    vNormalRoom=mat3(m)*normalize(mix(normalize(normal),around,.80*flesh+.34*hair));
    vBody=body;
    vSize=vec3(1.);
    vFace=vec3(0.);
    vSurface=vec4(surface.x,surface.y/255.,0.,0.);
    vSharp=vPrinted=vSeed=0.;
    vPrint=vec2(0.);
    vTone=pow(tone.rgb,vec3(2.2));
    vShade=surface.z/255.;
    #else
    vShade=1.;
    vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vec4 p=instanceMatrix*vec4(position,1.);
    vNormalRoom=mat3(instanceMatrix)*(normal/(size*size));
    vBody=position*size;
    vSize=size;
    vFace=normal;
    vSurface=surface;
    vSharp=sharp;
    vPrinted=crop.z;
    vPrint=crop.xy+uv*crop.zw;
    vTone=instanceColor;
    vSeed=seed;
    #endif
    vRoom=p.xyz;
    vec4 world=modelMatrix*p;
    vWorld=world.xyz;
    vEye=eye-p.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;

const noise = `
  float hash(vec2 p) {
    vec3 p3=fract(p.xyx*.1031);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }`;

const fragmentShader = `
  varying float vShade;
  varying vec3 vRoom, vWorld, vNormalRoom, vBody, vEye, vTone;
  varying vec2 vPrint;
  flat varying vec3 vSize, vFace;
  flat varying vec4 vSurface;
  flat varying float vSharp, vSeed, vPrinted;
  uniform vec4 lamps[${lampLimit}];
  uniform vec3 warmth;
  uniform float dark;
  uniform vec3 above;
  uniform sampler2D prints;
  uniform highp sampler2D cover;
  uniform vec3 below, key;
  ${noise}
  #ifdef PERSON
  ${facePaint}
  #endif

  // Height field seen from the ceiling. A widening set of taps gives contact
  // shadows under shelves and furniture.
  float shelter(vec3 p) {
    float hidden=0.;
    for (int i=0;i<12;i++) {
      float t=(float(i)+.5)/12.;
      float r=.012+.2*t;
      float a=float(i)*2.39996;
      vec2 uv=(p.xz+r*vec2(cos(a),sin(a)))/${(coverSpan * 2).toFixed(1)}*vec2(-1.,1.)+.5;
      float above=${coverTop.toFixed(2)}*(1.-texture2D(cover,uv).r)-p.y;
      hidden+=smoothstep(r*.25+.006,r*.25+.05,above)/(1.+above*.55);
    }
    return hidden/12.;
  }

  // Skin, cloth and hair. Patterns follow the sleeves as well as the body.
  vec3 dress(float kind, vec3 tone) {
    vec3 b=vec3(abs(vBody.x),vBody.yz);
    float arm=dot(b-vec3(.165,1.278,0.),vec3(.7036,-.7036,.1005));
    float sleeve=step(.03,arm)*step(.19,b.x);
    float along=mix(b.y,arm,sleeve), across=mix(vBody.x,b.z*1.3,sleeve);
    #ifdef PERSON
    if (kind<10.5) return drawFace(tone,vBody);
    #endif
    if (kind<11.5) return tone*(.90+.10*noise(vec2(along,across)*vec2(26.,17.))+.09*noise(vBody.xy*9.));
    if (kind<12.5) {
      float band=smoothstep(.36,.44,abs(fract(along/.046)-.5));
      return mix(tone,vec3(.045,.07,.13),band*.82)*(.92+.14*noise(vec2(along,across)*vec2(200.,70.)));
    }
    if (kind<13.5) {
      vec2 g=abs(fract(vec2(along,across)/.062)-.5);
      vec2 fine=abs(fract(vec2(along,across)/.062+.27)-.5);
      float check=.5*smoothstep(.22,.26,g.x)+.5*smoothstep(.22,.26,g.y);
      float line=max(smoothstep(.44,.47,fine.x),smoothstep(.44,.47,fine.y));
      return mix(tone*mix(1.15,.36,check),vec3(.62,.5,.3),line*.4)*(.93+.14*noise(vec2(along,across)*150.));
    }
    if (kind<14.5) {
      // Long flat strokes of the brush, not strands.
      float around=atan(vBody.x,vBody.z+.02);
      return tone*(.93+.14*smoothstep(.35,.65,noise(vec2(around*5.,vBody.y*6.))));
    }
    float twill=noise(vec2((vBody.x+vBody.y)*260.,(vBody.x-vBody.y)*50.));
    return tone*(.8+.26*twill)*mix(1.,1.28,smoothstep(.09,.0,abs(vBody.z-.04))*step(vBody.y,.62));
  }

  // Dim amber surroundings for polished metal and mirrors.
  vec3 surroundings(vec3 r) {
    float band=smoothstep(-.35,.1,r.y)-.55*smoothstep(.12,.3,r.y)+.7*smoothstep(.42,.75,r.y);
    return mix(vec3(.05,.034,.03),vec3(1.05,.72,.42),clamp(band,0.,1.)*(.7+.3*sin(r.x*5.+r.z*3.)));
  }

  #ifdef PERSON
  uniform float arrival;
  #endif
  void main() {
    #ifdef PERSON
    if (arrival < 1. && arrival <= fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))))) discard;
    #endif
    #ifdef OUTLINE
    vec3 ink=vTone*vec3(.26,.19,.20)+vec3(.006,.003,.004);
    #ifdef STREET
    ink*=.35+.65*above;
    #endif
    gl_FragColor=vec4(ink,1.);
    #include <colorspace_fragment>
    return;
    #endif
    vec3 n=normalize(vNormalRoom);
    vec3 view=normalize(vEye);
    float kind=vSurface.x;
    vec3 tone=vTone;
    vec3 face=abs(vFace);
    // Coordinates along the two visible edges of a box. The first follows its grain.
    vec2 flat2=face.x>.7?vBody.zy:face.y>.7?vBody.xz:vBody.xy;
    vec2 span=face.x>.7?vSize.zy:face.y>.7?vSize.xz:vSize.xy;
    if (vSharp<.5) { flat2=vec2(vBody.x+vBody.z*.7,vBody.y); span=vSize.xy; }
    vec2 grain=span.x>span.y?flat2:flat2.yx;
    float shift=vSeed*37.;
    if (vPrinted>0.) tone*=texture2D(prints,vPrint).rgb*1.45;
    else if (kind>9.5) tone=dress(kind,tone);
    else if (kind<.5) tone*=.93+.14*noise(vBody.xy*31.+vBody.z*23.+shift);
    else if (kind<1.5) {
      float g=noise(vec2(grain.x*2.6,grain.y*46.)+shift)*.6+noise(vec2(grain.x*9.,grain.y*140.)+shift)*.4;
      tone*=.7+.55*g+.1*vSeed;
    } else if (kind<2.5) {
      float t=vBody.y/vSize.y+.5;
      float gilt=step(abs(t-.88),.012)+step(abs(t-.83),.006)+step(abs(t-.1),.014);
      float label=step(.45,vSeed)*step(abs(t-.6),.13)*step(abs(vBody.x/vSize.x),.36);
      vec3 paper=mix(vec3(.82,.68,.45),tone*1.7,.25);
      tone=mix(tone,paper,clamp(gilt*.65+label*.75,0.,1.));
      tone*=1.-label*.6*step(.5,noise(vec2(vBody.x*150.,t*46.+shift)));
      tone*=1.-.45*pow(abs(vBody.x/vSize.x)*2.,4.);
    } else if (kind<3.5) {
      vec2 cell=flat2/.17+.5*span/.17;
      vec2 e=abs(fract(cell)-.5);
      tone*=.86+.28*hash(floor(cell)+shift);
      if (vSurface.w<-.5) tone*=mod(floor(cell.x)+floor(cell.y),2.)<.5?.24:1.;
      tone=mix(tone,tone*.34,smoothstep(.45,.485,max(e.x,e.y)));
    } else if (kind<4.5) {
      float mottled=noise(flat2*3.1+shift)*.55+noise(flat2*13.+shift)*.3+noise(flat2*57.)*.15;
      tone*=.72+.5*mottled;
    } else if (kind<5.5) {
      float row=grain.y/.155+.5*min(span.x,span.y)/.155;
      float board=hash(vec2(floor(row),vSeed*91.));
      float g=noise(vec2(grain.x*2.2+board*50.,grain.y*42.))*.65+noise(vec2(grain.x*11.,grain.y*150.)+board*9.)*.35;
      tone*=(.62+.55*g)*(.74+.5*board);
      tone*=1.-.72*smoothstep(.44,.49,abs(fract(row)-.5));
    } else if (kind<6.5) {
      float a=atan(vBody.z,vBody.x)*9.;
      float row=vBody.y*34.;
      float strand=sin(a+3.1416*mod(floor(row),2.));
      tone*=.5+.42*strand*strand+.34*abs(sin(row*3.1416));
    } else if (kind>8.5) {
      // Mirrors catch a warm blur of the room and a slanted glint.
      float slant=vBody.x*.8+vBody.y;
      tone=mix(vec3(.5,.36,.24),vec3(.95,.86,.7),smoothstep(-.6,.6,vBody.y+.25*noise(flat2*5.+shift)));
      tone+=.35*smoothstep(.09,.05,abs(slant-.12))+.22*smoothstep(.035,.015,abs(slant+.09));
    } else if (kind>7.5) {
      // Petals deepen toward the heart of the flower.
      float out1=length(vBody.xz)/vSize.x;
      tone*=mix(vec3(.62,.52,.5),vec3(1.16),smoothstep(.05,.85,out1))*(.9+.2*noise(vBody.xz*70.+shift));
    } else {
      float crust=noise(vBody.xz*17.+shift)*.5+noise(vBody.xy*41.+shift)*.35;
      tone=mix(tone*1.35,tone*vec3(.68,.5,.34),smoothstep(-.1,.95,n.y*.8+crust*.55));
    }
    // Worn highlights along box edges echo the painted timber outside.
    vec3 rim=mix(.5*vSize-abs(vBody),vec3(9.),step(.7,face));
    float worn=vSharp*(1.-smoothstep(.002,.013,min(rim.x,min(rim.y,rim.z))));
    tone*=1.+worn*(.34+.3*noise(vRoom.xy*19.+vRoom.z*13.));

    float open=1.-shelter(vWorld+n*.045);
    float corner=1.-.5*exp(-max(vRoom.y-${floorY.toFixed(2)},0.)*5.);
    corner*=1.-.42*exp(-max(vRoom.z+${roomDepth.toFixed(1)},0.)*3.4);
    corner*=1.-.4*exp(-max(${frontHalf.toFixed(2)}+vRoom.z*${((frontHalf - backHalf) / roomDepth).toFixed(3)}-abs(vRoom.x),0.)*4.5);
    vec3 light=mix(vec3(.115,.082,.074),vec3(.2,.138,.098),n.y*.5+.5);
    vec3 shine=vec3(0.);
    float lit=0., most=.0001;
    for (int i=0;i<${lampLimit};i++) {
      vec3 l=lamps[i].xyz-vRoom;
      float d2=dot(l,l);
      l*=inversesqrt(d2+.0001);
      float facing=clamp((dot(n,l)+.24)/1.24,0.,1.);
      float reach=lamps[i].w/(.34+d2)*mix(.4,1.,smoothstep(-.35,.25,l.y));
      light+=warmth*facing*reach;
      lit+=facing*reach;
      most+=reach;
      float spec=pow(max(dot(n,normalize(l+view)),0.),mix(14.,90.,vSurface.y));
      shine+=warmth*spec*reach*vSurface.y;
    }
    #ifdef PERSON
    open=mix(open,1.,.55);
    #endif
    light*=corner*mix(.24,1.,open);
    #ifdef PERSON
    // Two painted tones with a clean edge, instead of smooth plastic shading.
    float facing=max(dot(n,view),0.);
    float skinny=step(9.5,kind)*step(kind,10.5), hairy=step(13.5,kind)*step(kind,14.5);
    float tone2;
    #ifdef STREET
    // Out on the pavement: sky, sun or moon, and whichever lamps are near.
    vec3 away=normalize(vec3(vRoom.x,0.,vRoom.z));
    vec3 sunAt=normalize(vec3(away.z,0.,-away.x)*-.46+vec3(0.,.58,0.)+away*.67);
    float sun=dot(n,sunAt)*.5+.5;
    tone2=smoothstep(.56,.64,sun*mix(.70,1.,vShade));
    light=mix(below,above,n.y*.35+.62)*mix(.52,.86,vShade);
    light+=key*mix(.10,.92,tone2)*mix(.6,1.,vShade);
    light+=mix(warmth,vec3(1.18,1.,.8),.4)*lit*.62*mix(.55,1.,vShade);
    light/=1.+.30*light;
    #else
    float level=lit/most*mix(.60,1.,vShade)+.10*n.z;
    tone2=smoothstep(.45,.53,level);
    // Lamplight on people is a little less orange than on wood.
    vec3 glow=mix(warmth,vec3(1.18,1.0,.80),mix(.35,.74,skinny));
    vec3 even=vec3(.20,.160,.140)+glow*most*.52*corner*mix(.55,1.,open);
    vec3 cool=skinny>.5?vec3(.80,.62,.60):vec3(.60,.56,.66);
    vec3 painted=even*mix(cool,vec3(1.05),tone2);
    light=mix(light+vec3(.2,.155,.12)*.6,painted,.86)*mix(.60,1.,vShade);
    #endif
    light*=mix(.72,1.,smoothstep(.04,.26,facing));
    if (kind>9.5) shine*=0.;
    if (hairy>.5) {
      // A band of light round the crown, broken into points by the locks.
      vec3 q=(vBody-headAt.xyz)/headAt.w;
      float turn_=atan(q.x,q.z+.015);
      float tooth=abs(fract(turn_*2.3+.2)-.5)*.022+.010*noise(vec2(turn_*7.,3.));
      float band=smoothstep(.0,.0015,q.y-.176-tooth*.35)*smoothstep(.0,.0015,.190+tooth-q.y);
      tone+=(tone*.75+vec3(.035,.026,.020))*band*smoothstep(.25,.55,facing)*(.35+.65*tone2)*.8;
    }
    #endif
    #ifndef STREET
    // Street lanterns fill the side of things that faces the window.
    light+=(vec3(.42,.27,.12)+above*vec3(.36,.30,.26))*max(n.z,0.)*exp(min(vRoom.z,0.)*.62)*mix(.5,1.,open);
    // Goods on the pavement also pick up the evening sky.
    float outside=smoothstep(.05,.3,vRoom.z);
    light+=outside*above*above*.42*(.6+.4*n.y);
    #endif
    vec3 color=tone*light;
    if (vSurface.z>.5) {
      vec3 reflected=surroundings(reflect(-view,n));
      color=tone*(light*.42+reflected*.8*(.4+.6*open)*corner);
    }
    color+=shine*(.35+.65*open);
    #ifndef STREET
    // The far end of the shop falls into a warm haze.
    color=mix(color,vec3(.115,.062,.035),.34*smoothstep(-1.4,-4.1,vRoom.z));
    color*=1.-(.13+.25*outside)*dark;
    #endif
    if (vSurface.w>.0) {
      float centre=max(dot(n,view),0.);
      color=mix(color,vTone*(.68+.5*centre),vSurface.w);
    }
    color=color/(1.+.22*color);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

const clearShader = `
  varying vec3 vRoom, vNormalRoom, vBody, vEye, vTone;
  flat varying vec3 vFace, vSize;
  flat varying float vSharp;
  uniform vec4 lamps[${lampLimit}];
  uniform vec3 warmth;
  void main() {
    vec3 n=normalize(vNormalRoom), view=normalize(vEye);
    float edge=pow(1.-abs(dot(n,view)),2.2);
    vec3 rim=mix(.5*vSize-abs(vBody),vec3(9.),step(.7,abs(vFace)));
    edge=mix(edge*.55,.035+.4*(1.-smoothstep(.003,.012,min(rim.x,min(rim.y,rim.z)))),vSharp);
    vec3 color=vTone*edge*.6;
    for (int i=0;i<${lampLimit};i++) {
      vec3 l=normalize(lamps[i].xyz-vRoom);
      color+=warmth*pow(max(dot(n,normalize(l+view)),0.),130.)*min(lamps[i].w,1.)*.7;
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`;

export function roomLights(prints, { dark, above, below, key }) {
  return {
    prints: { value: prints },
    cover: { value: null },
    warmth: { value: new THREE.Color(1.36, 0.93, 0.53) },
    dark,
    above,
    below,
    key,
  };
}

export class Room {
  constructor(shared, matrix, halo) {
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.group.matrix.copy(matrix);
    this.halo = halo;
    this.frame = new THREE.Matrix4();
    this.batches = new Map();
    this.lamps = [];
    this.porches = [];
    this.actions = [];
    this.anchors = [];
    this.live = [];
    this.people = [];
    this.characters = [];
    this.arrival = { value: 0 };
    this.node = null;
    this.uniforms = {
      ...shared,
      arrival: this.arrival,
      eye: { value: new THREE.Vector3() },
      lamps: { value: Array.from({ length: lampLimit }, () => new THREE.Vector4(0, 2, -2, 0)) },
    };
  }

  // Draw inside a moved and turned frame, for furniture and the angled side walls.
  at(x, y, z, ry, draw) {
    const outer = this.frame;
    this.frame = outer.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    draw();
    this.frame = outer;
  }
  // A joint that moves. Everything drawn into it follows it.
  mover(parent) {
    const node = new THREE.Object3D();
    if (parent) parent.add(node);
    else {
      const anchor = new THREE.Object3D();
      anchor.matrixAutoUpdate = false;
      anchor.matrix.copy(this.frame);
      anchor.add(node);
      this.anchors.push(anchor);
    }
    return node;
  }
  into(node, draw) {
    const outer = [this.frame, this.node];
    this.frame = new THREE.Matrix4();
    this.node = node;
    draw();
    [this.frame, this.node] = outer;
  }
  animate(time) {
    for (const action of this.actions) action(time);
    for (const anchor of this.anchors) anchor.updateMatrixWorld(true);
    for (const person of this.people) person.settle();
    const matrix = new THREE.Matrix4();
    for (const { mesh, items } of this.live) {
      items.forEach((item, i) => {
        matrix.multiplyMatrices(item.node.matrixWorld, item.matrix);
        if (item.held && this.arrival.value < 0.5) matrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  // A sculpted person. Their bones are uniforms, in this room's space.
  person(person, geometry) {
    const uniforms = { ...this.uniforms, ...person.face, bones: { value: person.skin } };
    const defines = { PERSON: 1, ...(this.outdoors && { STREET: 1 }) };
    for (const line of [false, true]) {
      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        defines: line ? { ...defines, OUTLINE: 1 } : defines,
        side: line ? THREE.BackSide : THREE.FrontSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.layers.set(1);
      mesh.visible = false;
      this.characters.push(mesh);
      this.group.add(mesh);
    }
    this.people.push(person);
  }
  // Wall frames: x runs along the wall from its left end, z points into the room.
  leftWall(draw) {
    this.at(-frontHalf, 0, 0, Math.PI / 2 - cant, draw);
  }
  rightWall(draw) {
    this.at(backHalf, 0, -roomDepth, cant - Math.PI / 2, draw);
  }

  put(shape, color, matrix, finish = plain, crop) {
    const size = new THREE.Vector3().setFromMatrixScale(matrix);
    const reach = Math.max(size.x, size.y, size.z);
    const live = Boolean(this.node);
    const casts = !finish.glow && !finish.clear && !finish.airy && !live;
    const key = [shape, finish.clear ? 'clear' : 'solid', reach > 0.42, casts, live].join('-');
    if (!this.batches.has(key)) {
      this.batches.set(key, { shape, clear: finish.clear, coarse: reach > 0.42 && !live, casts, live, items: [] });
    }
    const at = matrix.elements;
    const jumble = Math.sin((this.frame.elements[12] + at[12]) * 127.1 + at[13] * 311.7 + at[14] * 74.7) * 4375.85;
    this.batches.get(key).items.push({
      node: this.node,
      held: this.addingStaff,
      seed: jumble - Math.floor(jumble),
      matrix: new THREE.Matrix4().multiplyMatrices(this.frame, matrix),
      color: new THREE.Color(color),
      surface: [finish.kind || 0, finish.gloss || 0, finish.metal || 0, finish.checks ? -1 : finish.glow || 0],
      crop: crop || [0, 0, 0, 0],
    });
  }
  add(shape, color, x, y, z, sx, sy, sz, finish, rx = 0, ry = 0, rz = 0, crop) {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      new THREE.Vector3(sx, sy, sz),
    );
    this.put(shape, color, matrix, finish, crop);
  }
  box(color, x, y, z, w, h, d, finish, rx, ry, rz) {
    this.add('box', color, x, y, z, w, h, d, finish, rx, ry, rz);
  }
  // Turned pieces: y is the base they stand on.
  turn(shape, color, x, y, z, r, h, finish, rx, ry, rz) {
    this.add(shape, color, x, y, z, r, h, r, finish, rx, ry, rz);
  }
  ball(color, x, y, z, w, h = w, d = w, finish) {
    this.add('ball', color, x, y, z, w, h, d, finish);
  }
  rod(color, from, to, r = 0.012, finish) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const along = b.clone().sub(a);
    const length = along.length();
    const turnTo = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
    this.put(
      'rod',
      color,
      new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), turnTo, new THREE.Vector3(r, length, r)),
      finish,
    );
  }
  print([x, y, w, h], px, py, pz, width, height, { rx = 0, ry = 0, tone = 0xffffff } = {}) {
    // Leave a pixel around each crop so filtering doesn't pick up its neighbours.
    const crop = [(x + 1) / 1774, 1 - (y + h - 1) / 887, (w - 2) / 1774, (h - 2) / 887];
    this.add('plane', tone, px, py, pz, width, height, 1, plain, rx, ry, 0, crop);
  }
  plate(map, x, y, z, w, h, ry = 0, transparent = false) {
    const material = new THREE.MeshBasicMaterial({ map, transparent, depthWrite: !transparent });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.multiplyMatrices(this.frame, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    this.group.add(mesh);
    return mesh;
  }
  light(x, y, z, power, size = 0.9) {
    const position = new THREE.Vector3(x, y, z).applyMatrix4(this.frame);
    this.lamps.push([...position.toArray(), power]);
    if (!size) return;
    const sprite = new THREE.Sprite(this.halo);
    sprite.position.copy(position);
    sprite.scale.setScalar(size);
    this.group.add(sprite);
  }

  // Lamps on the outside of the shop light the goods on the pavement.
  porch(x, y, z, power = 0.7) {
    this.porches.push([x, y, z, power]);
  }
  // One translucent ribbon per cup or pot. The two wisps weave together
  // above the rim and spread out as they cool.
  steam(x, y, z, size = 0.2) {
    const phase = { value: 0 };
    const ribbon = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 1.4, size * 2.3),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { phase },
        vertexShader: `
          varying vec2 at;
          void main() {
            at = uv;
            vec4 centre = modelViewMatrix * vec4(0., 0., 0., 1.);
            centre.xy += position.xy;
            gl_Position = projectionMatrix * centre;
          }`,
        fragmentShader: `
          uniform float phase;
          varying vec2 at;
          float curl(float x, float y, float wave) {
            float spread = .025 + y * .092;
            float centre = x + (.025 + y * .11) * sin(wave);
            return exp(-pow(abs(centre) / spread, 2.)) * (.67 + .33 * cos(wave * .7));
          }
          void main() {
            float t = at.y * 8. - phase;
            float x = at.x - .5 + at.y * .08 * sin(phase * .43);
            float steam = curl(x + .101, at.y, t) + curl(x - .094, at.y, t * .83 + 2.);
            float fade = smoothstep(0., .14, at.y) * (1. - smoothstep(.25, 1., at.y));
            gl_FragColor = vec4(1., .92, .76, .38 * fade * steam);
            #include <colorspace_fragment>
          }`,
      }),
    );
    ribbon.position.set(x, y + size * 1.15, z).applyMatrix4(this.frame);
    ribbon.layers.set(1);
    this.group.add(ribbon);
    this.actions.push((time) => (phase.value = time * 2.6 + x * 7));
  }

  shell({ wall, trim, floor, ceiling = 0x3a271d, lower = trim, checks = false, posts = true }) {
    const mid = -roomDepth / 2;
    this.box(floor, 0, floorY - 0.03, mid - 0.02, 5.96, 0.06, roomDepth + 0.04, checks ? { ...tiles, checks } : planks);
    this.box(ceiling, 0, 3.01, mid, 5.96, 0.05, roomDepth, { ...planks, airy: true });
    for (const z of [-0.95, -1.95, -2.95]) {
      this.box(trim, 0, 2.93, z, 5.7, 0.11, 0.11, { ...wood, airy: true });
    }
    const panel = (length) => {
      const x = length / 2;
      this.box(wall, x, 1.98, -0.04, length, 2.1, 0.08, plaster);
      // Vertical boards below the rail.
      for (let i = 0, n = Math.round(length / 0.62); i < n; i++) {
        this.box(lower, ((i + 0.5) * length) / n, 0.62, -0.025, length / n, 0.84, 0.07, planks);
      }
      this.box(trim, x, 1.06, 0.012, length, 0.07, 0.06, wood);
      this.box(trim, x, 0.29, 0.012, length, 0.12, 0.045, wood);
      this.box(trim, x, 2.55, 0.008, length, 0.06, 0.04, wood);
      if (posts) for (let i = 0; i <= 3; i++) this.box(trim, (i * length) / 3, 1.62, 0.006, 0.085, 2.8, 0.06, wood);
    };
    const side = Math.hypot(roomDepth, frontHalf - backHalf);
    this.leftWall(() => panel(side));
    this.rightWall(() => panel(side));
    this.at(-backHalf, 0, -roomDepth, 0, () => panel(backHalf * 2));
  }

  finish(scene) {
    this.lamps.slice(0, indoorLamps).forEach((lamp, i) => this.uniforms.lamps.value[i].set(...lamp));
    this.porches.slice(0, 2).forEach((lamp, i) => this.uniforms.lamps.value[indoorLamps + i].set(...lamp));
    const solid = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader });
    const clear = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader: clearShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const batch of this.batches.values()) {
      const { items } = batch;
      const geometry = shapes[batch.shape].clone();
      const fill = (key) => new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i[key])), 4);
      geometry.setAttribute('surface', fill('surface'));
      geometry.setAttribute('crop', fill('crop'));
      geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(items.map((i) => i.seed)), 1));
      if (!geometry.attributes.sharp) {
        const blank = new Float32Array(geometry.attributes.position.count);
        geometry.setAttribute('sharp', new THREE.BufferAttribute(blank, 1));
      }
      const mesh = new THREE.InstancedMesh(geometry, batch.clear ? clear : solid, items.length);
      items.forEach((item, i) => {
        mesh.setMatrixAt(i, item.matrix);
        mesh.setColorAt(i, item.color);
      });
      if (batch.live) {
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.live.push({ mesh, items });
      }
      // Layer 0 shows in puddles, layer 1 only in the main view, layer 2 casts shade.
      mesh.layers.set(batch.coarse ? 0 : 1);
      if (batch.casts) mesh.layers.enable(2);
      this.group.add(mesh);
    }
    this.batches.clear();
    this.animate(1);
    scene.add(this.group);
    this.group.updateMatrixWorld(true);
    this.inverse = this.group.matrixWorld.clone().invert();
  }

  look(camera, reach) {
    const eye = this.uniforms.eye.value.copy(camera.position).applyMatrix4(this.inverse);
    // Rooms on the far side of the block only have their backs to the camera.
    this.group.visible = eye.z > -0.2 && Math.abs(eye.x) < reach;
  }
}

// One view down through the ceilings captures the furniture for soft shade.
export function coverRooms(renderer, scene, rooms, shared) {
  shared.cover.value?.dispose();
  const size = Math.min(3072, renderer.capabilities.maxTextureSize);
  const target = new THREE.WebGLRenderTarget(size, size, {
    format: THREE.RedFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedShortType),
  });
  const camera = new THREE.OrthographicCamera(-coverSpan, coverSpan, coverSpan, -coverSpan, 0, coverTop);
  camera.position.y = coverTop;
  // Looking down with +Z at the top of the image gives u=-x and v=z.
  camera.up.set(0, 0, 1);
  camera.lookAt(0, 0, 0);
  camera.layers.set(2);
  camera.updateMatrixWorld();
  const visible = rooms.map(({ group }) => group.visible);
  rooms.forEach(({ group }) => (group.visible = true));
  const previous = scene.overrideMaterial;
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  scene.overrideMaterial.dispose();
  scene.overrideMaterial = previous;
  rooms.forEach(({ group }, i) => (group.visible = visible[i]));
  shared.cover.value = target.depthTexture;
}
