import * as THREE from 'three';

// Faces are drawn, not modelled. The eyes, brows, nose and mouth are painted onto the smooth
// head as clean shapes, as on an animation cel, so they stay sharp up close and can blink,
// look around and smile. Sizes come from art/people.py, in head space: x is measured along
// the curve of the face, y from the base of the skull.
export function faceUniforms({ neck, paint }) {
  const of = (key) => ({ value: new THREE.Vector4(...paint[key], 0).clone() });
  const ink = (key) => ({ value: new THREE.Color().setRGB(...paint[key], THREE.SRGBColorSpace) });
  return {
    headAt: { value: new THREE.Vector4(...neck, paint.size) },
    eyeShape: of('eye'),
    lidShape: of('lid'),
    browShape: of('brow'),
    mouthShape: of('mouth'),
    noseShape: of('nose'),
    irisColor: ink('iris'),
    inkColor: ink('ink'),
    browColor: ink('hair'),
    // blink, gaze across, gaze up, how far the mouth is open
    mood: { value: new THREE.Vector4() },
    // smile, brow lift, happy eyes
    cheer: { value: new THREE.Vector3() },
  };
}

export const facePaint = `
  uniform vec4 headAt, eyeShape, lidShape, browShape, mouthShape, noseShape, mood;
  uniform vec3 irisColor, inkColor, browColor, cheer;

  // A stroke of the pen: distance from its middle, and its half width.
  float stroke(float d, float w, float aa) { return 1.-smoothstep(max(w,aa*.55)-aa*.5,max(w,aa*.55)+aa*.5,abs(d)); }

  vec3 drawFace(vec3 skin, vec3 body) {
    vec3 q=(body-headAt.xyz)/headAt.w;
    float u=atan(q.x,q.z+.010)*.088, y=q.y;
    float aa=clamp(length(vec2(dFdx(y),dFdy(y)))*1.1,.00018,.0045);
    if (q.z<.012||y<.004||y>.165) return skin;
    vec3 color=skin;
    vec3 line=skin*vec3(.40,.22,.20);
    float s=u<0.?-1.:1.;

    // Warm cheeks.
    vec2 c=vec2((abs(u)-.0455)/.0165,(y-.0765-.002*cheer.x)/.0098);
    color=mix(color,skin*vec3(1.10,.60,.53),exp(-dot(c,c))*(.34+.16*cheer.x)*noseShape.w);

    if (browShape.w>0.) {
      vec2 cell=vec2(u,y)/.0072, id=floor(cell);
      float h=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5);
      vec2 spot=fract(cell)-.5-.5*(vec2(h,fract(h*57.))-.5);
      float dot_=(1.-smoothstep(.0007,.0010+aa,length(spot)*.0072))*step(.45,fract(h*91.));
      color=mix(color,skin*vec3(.72,.42,.30),dot_*browShape.w*step(abs(abs(u)-.029),.020)*step(abs(y-.0800),.0085)*.7);
    }

    // The nose is a short shadow under the tip.
    float nx=u/noseShape.y;
    float nose=stroke(y-noseShape.x-.0013*nx*nx,.00062*(1.-.5*abs(nx)),aa)*step(abs(nx),1.);
    color=mix(color,line,nose*.62);
    vec2 side=(vec2(u-.0062,y-.0835))/vec2(.0048,.0085);
    color=mix(color,skin*vec3(.86,.70,.66),(1.-smoothstep(.4,1.1,length(side)))*.30);

    // Eyes. t runs from the inner corner, -1, to the outer, 1.
    vec2 e=vec2(abs(u)-eyeShape.x,y-eyeShape.y);
    float t=e.x/eyeShape.z, arch=sqrt(max(0.,1.-t*t));
    e.y-=e.x*lidShape.x;
    float up=eyeShape.w*pow(arch,.78)*(1.+.10*t);
    float low=-eyeShape.w*.70*pow(arch,1.15);
    // Shut, the lids meet in a soft line that curves down. When happy it curves up.
    float shut=mix(low*.62,eyeShape.w*(.62*arch-.18),cheer.z);
    float close=max(mood.x,cheer.z);
    // A smile pushes the lower lid up a little.
    low*=1.-.22*cheer.x;
    up=mix(up,shut,close); low=mix(low,shut,close);
    float across=step(abs(t),1.);
    float open=smoothstep(-aa*.5,aa*.5,up-e.y)*smoothstep(-aa*.5,aa*.5,e.y-low)*across*(1.-smoothstep(.85,.97,close));
    if (open>0.) {
      vec2 g=vec2(u-s*eyeShape.x-mood.y,y-eyeShape.y-mood.z-.0006)/vec2(1.,1.14);
      float r=lidShape.z, d=length(g)/r, soft=aa/r;
      vec3 ball=vec3(.88,.85,.80)*mix(.66,1.,smoothstep(.0002,.0052,up-e.y));
      // Dark under the lid and clear at the bottom, with a crisp rim.
      vec3 iris=mix(irisColor*.42,irisColor*1.75+vec3(.035,.022,.012),smoothstep(.45,-.85,g.y/r));
      iris=mix(iris,irisColor*.16,smoothstep(.80-soft,.80+soft,d));
      iris=mix(irisColor*.07+.004,iris,smoothstep(.46-soft,.46+soft,d));
      ball=mix(iris,ball,smoothstep(1.-soft,1.+soft,d));
      float light=1.-smoothstep(.27-soft,.27+soft,length(g/r-vec2(-.30,.40)));
      light=max(light,.75*(1.-smoothstep(.13-soft,.13+soft,length(g/r-vec2(.34,-.42)))));
      ball=mix(ball,vec3(1.25,1.2,1.1),light);
      color=mix(color,ball,open);
    }
    // The upper lid is the strongest line, and it thickens towards the outer corner.
    float slope=-eyeShape.w/eyeShape.z*t/max(arch,.30)*(1.-close*.7);
    float lean=1./sqrt(1.+slope*slope);
    float weight=mix(.00065,.00175*lidShape.y,smoothstep(-1.,.35,t))*(1.-.25*close);
    float lash=stroke((e.y-up-weight*.35)*lean,weight,aa)*across;
    // It leaves the eye in a short flick.
    float bend=mix(eyeShape.w*.60,shut*.5,close);
    vec2 from=vec2(eyeShape.z*.86,bend), to=vec2(eyeShape.z*(1.04+.12*lidShape.y),bend*.30+.0008*lidShape.y);
    float along=clamp(dot(e-from,to-from)/dot(to-from,to-from),0.,1.);
    lash=max(lash,stroke(length(e-mix(from,to,along)),weight*(1.-.8*along),aa));
    color=mix(color,inkColor,lash);
    // Fainter lines: the lower lid, and the fold above.
    color=mix(color,line,stroke((e.y-low)*lean,.0004,aa)*across*smoothstep(-.35,.45,t)*.6*(1.-close));
    color=mix(color,line,stroke(e.y-up-.0030-.0008*t,.00036,aa)*step(-.62,t)*step(t,.96)*.42*(1.-close));

    // Brows.
    vec2 b=vec2(abs(u)-eyeShape.x-.0008,y-eyeShape.y-browShape.x-cheer.y*.0045);
    float bt=b.x/.0165;
    float brow=stroke(b.y+b.x*browShape.z-.0034*(1.-bt*bt)+.0012*bt,browShape.y*sqrt(max(0.,1.-bt*bt))*mix(1.,.58,smoothstep(-.4,1.,bt)),aa);
    color=mix(color,browColor,brow*step(abs(bt),1.)*.92);

    // The mouth: one line, which can open into a smile.
    float m=u/(mouthShape.y*(1.+.16*cheer.x));
    float grin=(mouthShape.z+.55*cheer.x)*.0052;
    float top=mouthShape.x+grin*(m*m-.35);
    float gap=mood.w*.0125*pow(max(0.,1.-m*m),.62);
    float inside=smoothstep(-aa*.5,aa*.5,top-y)*smoothstep(-aa*.5,aa*.5,y-top+gap)*step(abs(m),1.)*smoothstep(.02,.12,mood.w);
    vec3 dark=vec3(.20,.035,.030);
    dark=mix(dark,vec3(.60,.17,.14),smoothstep(-.0008,.0008,(top-y)-gap*.58-.0012*m*m));
    dark=mix(dark,vec3(.90,.84,.76),smoothstep(.0008,-.0004,(top-y)-.0024)*step(.35,mood.w)*step(abs(m),.82));
    color=mix(color,skin*vec3(1.0,.50,.46),noseShape.z*.5*exp(-pow(length(vec2(m*.95,(y-mouthShape.x+gap*.5)/(.0052+gap*.5))),4.)));
    color=mix(color,dark,inside);
    float lips=.00085*(1.-.45*abs(m));
    color=mix(color,line*.8,stroke(y-top,lips,aa)*step(abs(m),1.)*.95);
    color=mix(color,line,stroke(y-top+gap,.0005,aa)*step(abs(m),.96)*step(.03,mood.w)*.8);
    // Corners tuck in, and a touch of shade sits under the lower lip.
    color=mix(color,line,(1.-smoothstep(.0004,.0011+aa,length(vec2(abs(u)-mouthShape.y*(1.+.16*cheer.x),y-mouthShape.x-grin*.65))))*.7);
    color=mix(color,line,stroke(y-top+gap+.0066,.0004,aa)*step(abs(m),.34)*.26);

    // Years of smiling.
    if (lidShape.w>0.) {
      float fold=stroke(length(vec2(abs(u)-.0060,y-.0640)/vec2(1.,1.15))-.0205,.0004,aa)*step(.0160,abs(u))*smoothstep(.060,.064,y)*step(y,.0800);
      float bag=stroke(e.y-low+.0042,.0003,aa)*step(abs(t),.7);
      float feet=stroke(abs(e.y+.0006)-.35*max(0.,e.x-eyeShape.z*1.18),.0003,aa)*step(eyeShape.z*1.25,e.x)*step(e.x,eyeShape.z*1.62);
      color=mix(color,line,max(fold,max(bag*.8,feet))*lidShape.w*.55);
    }
    return color;
  }`;
