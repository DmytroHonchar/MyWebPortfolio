import * as THREE from 'three';
import { breeze } from './wind.js';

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

// The camera stays level, so the mirrored scene shares the main camera's
// horizontal coordinates. Reflect its vertical coordinates around the horizon.
export function landscape(scene, valley, clouds, climate) {
  const { set, ...light } = climate;
  const mirror = new THREE.WebGLRenderTarget(768, 432);
  const below = new THREE.PerspectiveCamera();
  const uniforms = {
    ...light,
    moonLight: { value: 1 },
    panorama: { value: valley },
    clouds: { value: clouds },
    breeze,
    aspect: { value: 1 },
    phase: { value: 0 },
    horizon: { value: 0 },
    reflection: { value: mirror.texture },
  };
  valley.wrapS = THREE.MirroredRepeatWrapping;
  clouds.wrapS = THREE.RepeatWrapping;
  // Without mipmaps the seam where the clouds repeat stays invisible.
  clouds.generateMipmaps = false;
  clouds.minFilter = THREE.LinearFilter;
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv=uv;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
      fragmentShader: `
      varying vec2 vUv;
      uniform float phase, aspect, moonLight, breeze, stars, moon, rise, cover, rainbow;
      uniform vec3 sky, lift, glow, land, shade, midtone, sunlit, gloom, veil;
      uniform sampler2D panorama, clouds;
      ${noise}
      float billow(vec2 p) { return noise(p)*.5+noise(p*2.1+3.)*.27+noise(p*4.3+9.)*.15+noise(p*9.+5.)*.08; }

      void main(){
        float height=mix(.71,.435,smoothstep(.68,1.32,aspect));
        vec2 st=vec2(.61+(vUv.x-.5)*min(aspect*.38,.89) + phase, 1.-(1.-vUv.y)/height);
        vec3 paint=texture2D(panorama,st).rgb;
        float hills=max((1.-smoothstep(.165,.200,paint.r))*(1.-smoothstep(.440,.450,st.y)),1.-smoothstep(.385,.400,st.y));
        float up=max(st.y-.42,0.);

        // Open sky, with the low sun's colour spread along the horizon.
        vec3 col=paint*sky+lift;
        float side=.45+.55*exp(-1.6*abs(vUv.x-.12));
        col+=glow*side*exp(-up*7.);

        // Stars sit still in the sky and twinkle one at a time.
        if (stars>0.) {
          vec2 cell=st*vec2(200.,76.*height);
          vec2 id=floor(cell);
          float h=hash(id+3.);
          vec2 spot=fract(cell)-.5-.6*(vec2(hash(id+11.),hash(id+27.))-.5);
          float size=mix(.10,.24,fract(h*57.));
          float star=step(.90,h)*(1.-smoothstep(size*.35,size,length(spot)));
          float twinkle=.72+.28*sin(breeze*(1.+2.*fract(h*91.))+h*80.);
          float band=smoothstep(.32,.0,abs(st.y-.84+.32*sin(st.x*2.6)))*noise(st*vec2(16.,9.))*noise(st*vec2(60.,26.)+4.);
          col+=stars*smoothstep(.02,.2,up)*(star*twinkle*mix(vec3(.55,.68,1.),vec3(1.,.86,.62),fract(h*33.))+band*vec3(.035,.045,.095));
        }

        // The crescent climbs from behind the roofs.
        vec2 toMoon=(vUv-vec2(.735+phase*.9,.85-.34*(1.-rise)))*vec2(aspect,1.);
        float crescent=(1.-smoothstep(.030,.032,length(toMoon)))*smoothstep(.026,.028,length(toMoon+vec2(.013,-.010)));
        float shine=exp(-length(toMoon)*13.)*.10+exp(-length(toMoon)*4.)*.03;
        col+=moonLight*moon*(1.-cover)*(crescent*vec3(.85,.74,.59)+shine*stars*vec3(.6,.75,1.));

        // Three painted tones for the tall clouds, recoloured through the day.
        vec4 bank=texture2D(clouds,vec2(st.x-breeze*.0018,(st.y-.38)/.62));
        float tone=smoothstep(.17,.86,dot(bank.rgb,vec3(.3,.59,.11)));
        vec3 cumulus=tone<.5?mix(shade,midtone,tone*2.):mix(midtone,sunlit,tone*2.-1.);
        cumulus=mix(cumulus,mix(gloom*1.5,veil*1.35,tone),cover*.8);
        cumulus+=glow*.35*side*exp(-up*9.);
        col=mix(col,cumulus,bank.a);

        // Rain clouds roll in from the windward side in low, heavy folds.
        if (cover>0.) {
          vec2 q=vec2(st.x*3.4-breeze*.010,st.y*7.5);
          float fold=billow(q+.7*billow(q*1.3+vec2(breeze*.006,2.)));
          float front=cover*1.75-vUv.x*.62-(fold-.5)*.5-.12;
          float deck=smoothstep(.0,.34,front)*mix(.62,1.,smoothstep(.02,.30,up));
          float lit=smoothstep(.40,.46,fold)*.45+smoothstep(.52,.57,fold)*.35+smoothstep(.62,.66,fold)*.2;
          col=mix(col,mix(gloom,veil,lit*(1.-.35*smoothstep(.1,.6,up))),deck*.94);
          col+=glow*.10*exp(-up*10.)*cover;
        }

        // A rainbow hangs in the wet air in front of the clouds.
        if (rainbow>0.) {
          float d=(length((vUv-vec2(.86,.30))*vec2(aspect,1.))-.555)/.075;
          vec3 hue=clamp(vec3(1.5-abs(d*3.-2.6),1.4-abs(d*3.-1.5),1.4-abs(d*3.-.5)),0.,1.);
          float arc=smoothstep(.0,.25,d)*(1.-smoothstep(.75,1.,d));
          col=mix(col,col*.55+hue*vec3(.95,.72,.95),rainbow*arc*.52);
        }

        // The hills stand in front of it all, and fade into the rain.
        vec3 ground=paint*land+lift*.6+glow*.10*side*smoothstep(.36,.46,st.y);
        ground=mix(ground,veil*.62,cover*.42*smoothstep(.12,.42,st.y));
        col=mix(col,ground,hills);
        col=mix(col,land*vec3(.034,.097,.122),1.-smoothstep(-.08,.06,st.y));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  scene.add(sky);

  const street = new THREE.Mesh(
    new THREE.CircleGeometry(27, 96),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
      varying vec3 world;
      varying vec4 clip;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        clip=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_Position=clip;
      }`,
      fragmentShader: `
      varying vec3 world;
      varying vec4 clip;
      uniform sampler2D reflection;
      uniform float horizon, wet, falling, breeze;
      uniform vec3 road, above;
      ${noise}
      // Rings where drops land, spreading and fading in the puddles.
      vec2 rings(vec2 p, float time) {
        vec2 id=floor(p), total=vec2(0.);
        float h=hash(id+7.), beat=time*(.8+.5*h)+h*13.;
        vec2 d=fract(p)-.5-.45*(vec2(hash(id+floor(beat)*1.7),hash(id+floor(beat)*2.9+5.))-.5);
        float age=fract(beat), r=length(d);
        float ring=smoothstep(.055,.0,abs(r-age*.30))*(1.-age)*step(hash(id+floor(beat)+31.),falling);
        return normalize(d+1e-4)*ring;
      }
      void main(){
        vec2 uv=clip.xy/clip.w*.5+.5;
        vec2 p=world.xz;
        float n=noise(p*1.6)*.5+noise(p*6.)*.27+noise(p*17.)*.16+noise(p*45.)*.07;
        // As the street dries, the water draws back into the deepest puddles.
        float dry=1.-wet;
        float puddle=smoothstep(.32+.20*dry,.57+.13*dry,n);
        vec2 splash=falling>0.?rings(p*2.3,breeze)+rings(p*3.7+4.,breeze+3.)*.7:vec2(0.);
        float chips=hash(floor(p*108.));
        float wave=noise(p*16.)-.5;
        vec2 q=vec2(uv.x, 2.*horizon-uv.y-.204);
        q.x+=wave*.014+(chips-.5)*.007;
        q.y+=(noise(p*7.)-.5)*.047+wave*.087+(chips-.5)*.016;
        q+=splash*vec2(.012,.030)*puddle;
        vec3 light=texture2D(reflection,q).rgb*.5;
        light+=texture2D(reflection,q+vec2(.003,.016)).rgb*.25;
        light+=texture2D(reflection,q-vec2(.003,.016)).rgb*.25;
        vec3 ground=road*(.52+n*.8+chips*.16)*(1.+.45*dry*(1.-puddle));
        vec3 color=ground+above*length(splash)*puddle*.10+light*(.085*(1.-.6*dry)+1.06*puddle)*smoothstep(.0,.1,q.y);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  street.rotation.x = -Math.PI / 2;
  scene.add(street);
  return function draw(renderer, camera, phase, moon, moved, reflectionOnly) {
    uniforms.moonLight.value = moon;
    const aspect = camera.aspect;
    uniforms.phase.value = phase;
    uniforms.aspect.value = aspect;
    uniforms.horizon.value = (1 - camera.projectionMatrix.elements[9]) * 0.5;
    mirror.setSize(768, Math.min(960, Math.round(768 / aspect)));
    below.copy(camera);
    // Small things inside the shops don't show in the puddles.
    below.layers.set(0);
    below.position.y *= -0.77;
    // Keep the reflected windows inside the render target on wide screens.
    below.projectionMatrix.elements[9] += 0.408;
    street.visible = sky.visible = false;
    // The puddles hold still while only the people inside move.
    if (moved) {
      renderer.setRenderTarget(mirror);
      renderer.setClearColor(climate.still.value);
      renderer.render(scene, below);
      renderer.setRenderTarget(null);
    }
    street.visible = sky.visible = true;
    if (!reflectionOnly) renderer.render(scene, camera);
  };
}

// Drops that gather along each eave and fall to the pavement, long after the rain has stopped.
// Each run of eave is given in its shop's own space: from x, to x, height, distance forward.
const eaves = [
  [[-3.4, 3.4, 3.19, 1.03]],
  [[-3.2, 3.2, 3.3, 0.34]],
  [[-2.95, 1.5, 2.42, 1.16], [1.6, 3.1, 3.3, 0.3]],
  [[-3.4, -1.75, 3.3, 0.9], [-1.6, 1.6, 3.5, 1.28], [1.75, 3.4, 3.3, 0.9]],
  [[-3.0, 1.5, 2.52, 1.2], [1.6, 3.1, 3.35, 0.35]],
  [[-3.2, 3.2, 3.32, 0.6]],
  [[-2.9, 3.0, 2.5, 1.0]],
  [[-3.2, 3.2, 2.78, 0.5]],
];
export function drips(scene, climate, places) {
  const starts = [],
    sides = [],
    seeds = [];
  const at = new THREE.Vector3();
  places.forEach((matrix, shop) => {
    const side = new THREE.Vector3().setFromMatrixColumn(matrix, 0);
    for (const [from, to, y, z] of eaves[shop]) {
      const count = Math.round((to - from) * 7);
      for (let i = 0; i < count; i++) {
        const seed = Math.abs(Math.sin(i * 12.9 + shop * 78.2 + from * 3.1) * 43758.5) % 1;
        at.set(from + ((i + seed * 0.8) / count) * (to - from), y, z + 0.02).applyMatrix4(matrix);
        starts.push(...at);
        sides.push(side.x, side.z);
        seeds.push(seed, (seed * 97.3) % 1);
      }
    }
  });
  const shape = new THREE.InstancedBufferGeometry();
  shape.index = new THREE.PlaneGeometry().index;
  shape.setAttribute('position', new THREE.PlaneGeometry().attributes.position);
  shape.setAttribute('start', new THREE.InstancedBufferAttribute(new Float32Array(starts), 3));
  shape.setAttribute('side', new THREE.InstancedBufferAttribute(new Float32Array(sides), 2));
  shape.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 2));
  const amount = { value: 0 };
  const mesh = new THREE.Mesh(
    shape,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { amount, breeze, above: climate.above },
      vertexShader: `
      attribute vec3 start;
      attribute vec2 side, seed;
      uniform float amount, breeze;
      varying vec2 vAt;
      varying float vFade;
      void main(){
        // Swell on the edge, let go, then fall faster and faster.
        float beat=fract(breeze*(.42+.35*seed.x)+seed.y), fall=max(beat-.42,0.)/.58;
        float hang=smoothstep(.0,.40,beat);
        float drop=(start.y-.22)*fall*fall;
        float tall=mix(.030*hang,.19,smoothstep(.0,.5,fall));
        vec3 p=start+vec3(side.x,0.,side.y)*position.x*(.013+.005*hang);
        p.y+=position.y*tall-drop-tall*.5;
        vAt=position.xy;
        vFade=step(seed.x,amount)*hang*smoothstep(.0,.05,p.y-.20);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        // Drops right in front of your face would only be a blur.
        vFade*=smoothstep(3.,5.,gl_Position.w);
      }`,
      fragmentShader: `
      uniform vec3 above;
      varying vec2 vAt;
      varying float vFade;
      void main(){
        float body=(1.-smoothstep(.15,.5,abs(vAt.x)))*smoothstep(-.5,-.38,vAt.y)*smoothstep(.5,-.1,vAt.y);
        gl_FragColor=vec4(above*1.1+.16,body*vFade*.75);
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  mesh.visible = false;
  scene.add(mesh);
  return (value) => {
    amount.value = value;
    mesh.visible = value > 0.001;
  };
}

// Rain is drawn on its own canvas, over the street.
export function rainLayer(canvas) {
  const ctx = canvas.getContext('2d');
  // Far drops are small, pale and slow; near ones are long and quick.
  const drops = Array.from({ length: 640 }, (_, i) => {
    const near = i % 5 === 0;
    return {
      x: Math.random(),
      y: Math.random(),
      near,
      speed: (near ? 1.25 : 0.62) + Math.random() * 0.4,
      turn: Math.random(),
    };
  });
  // Share the street clock and visibility checks. A still frame in reduced
  // motion includes the rain, with no separate animation loop left running.
  return (amount, time, width, height) => {
    if (canvas.hidden !== (amount <= 0)) canvas.hidden = amount <= 0;
    if (!amount) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    // Gusts tip the rain over and let it straighten again.
    const slant = 0.05 + 0.07 * amount + 0.045 * Math.sin(time * 0.55) + 0.02 * Math.sin(time * 1.7);
    const share = Math.min(1, width / 1400 + 0.12);
    for (const near of [false, true]) {
      ctx.beginPath();
      ctx.lineWidth = near ? 1.25 : 0.8;
      ctx.strokeStyle = near ? 'rgba(226,240,255,.34)' : 'rgba(210,230,250,.30)';
      for (const drop of drops) {
        // The first drops are few. More join in as the rain sets in.
        if (drop.near !== near || drop.turn > amount * share) continue;
        const fall = (drop.y + time * drop.speed) % 1.1;
        const y = (fall - 0.05) * height;
        const x = (((drop.x + slant * fall * (height / width)) % 1) + 1) % 1;
        const long = drop.speed * (near ? 26 : 17) * (0.55 + 0.45 * amount);
        ctx.moveTo(x * width, y);
        ctx.lineTo(x * width + slant * long, y + long);
      }
      ctx.stroke();
    }
  };
}
