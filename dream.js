export function makeDream({
  T,
  scene,
  grain,
  glaze,
  flowersMesh,
  leafMesh,
  pollenMesh,
  bark,
  sep,
  canvas,
  V,
  R,
  rand,
  view,
  renderer,
  sky,
}) {
  const time = { value: 0 },
    opening = { value: 0 },
    wind = { value: 0 },
    active = { value: 0 };
  const env = new T.Group();
  scene.add(env);
  env.visible = false;
  const uniforms = {
    clockT: time,
    aperture: opening,
    wind,
    awake: active,
    tex: { value: grain },
  };
  const glsl = "uniform float clockT,aperture,wind,awake;\n";
  const { sin, cos, PI } = Math;
  function add(g, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.userData.decor = true;
    env.add(o);
    return o;
  }
  const plane = (w, h) => new T.PlaneGeometry(w, h);
  const sun = new T.PointLight(0xffbf67, 0, 17, 1.8);
  sun.position.set(3.2, 5, -3.6);
  scene.add(sun);
  // Each flower in the painted repeating pattern turns around its own centre.
  glaze.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.fragmentShader =
      glsl +
      `
vec2 bloomUV(vec2 p, vec2 center, float radius){
vec2 v=p-center;
float w=1.-smoothstep(.62,1.14,length(v)/radius);
float phase=clockT*1.65+center.y*.03;
float a=w*(.53*sin(phase)+.17*sin(phase*.51));
return center+mat2(cos(a),-sin(a),sin(a),cos(a))*v*(1.+.145*w*sin(phase+1.5));
}
` +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
vec2 chinaUV=vMapUv;
float shimmer=0.;
if(awake>.5){
float band=smoothstep(.15,.205,chinaUV.y)*(1.-smoothstep(.60,.664,chinaUV.y));
chinaUV.x+=.028*sin(clockT*.66+chinaUV.y*6.)*band+.012*clockT;
vec2 p=vec2(fract(chinaUV.x*4.)*512.,(1.-chinaUV.y)*1024.);
vec2 origin=p;
p=bloomUV(p,vec2(95.,585.),108.);
p=bloomUV(p,vec2(259.,723.),83.);
p=bloomUV(p,vec2(380.,526.),87.);
p=bloomUV(p,vec2(181.,410.),56.);
p=bloomUV(p,vec2(440.,805.),52.);
chinaUV+=(p-origin)/vec2(2048.,-1024.);
shimmer=pow(.5+.5*cos(chinaUV.y*24.+chinaUV.x*25.13274-clockT*3.),8.);
}
vec4 pigment=texture2D(map,chinaUV);
diffuseColor*=pigment;
totalEmissiveRadiance+=vec3(.055,.41,.83)*shimmer*(1.-pigment.r)*.83;
`,
      );
  };
  function sway(m) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader =
        glsl +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
 #include <begin_vertex>
 vec3 q=(modelMatrix*vec4(position,1.)).xyz;
 float h=max(q.y-3.13,0.);
 float phase=clockT*2.35-q.x*1.34+q.z;
 vec3 offset=wind*h*vec3(.072+.064*sin(phase*.52)+.023*sin(phase*1.75),.017*cos(phase),.033*sin(phase*.87));
 transformed+=mat3(inverse(modelMatrix))*offset;
 `,
        );
    };
  }
  for (const m of [
    flowersMesh.material,
    leafMesh.material,
    pollenMesh.material,
    bark,
    sep,
  ])
    sway(m);
  const vertexShader =
    "varying vec3 q;void main(){q=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}";
  add(
    plane(110, 80),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader:
        glsl +
        `
varying vec3 q;uniform sampler2D tex;
float n(vec2 p){return texture2D(tex,p/1024.).r-.5;}
void main(){
vec2 p=q.xy-vec2(.35,3.5);
float t=clockT;
float shake=.22*sin(p.y*1.9+t*.46)+.085*sin(p.y*5.7-t)+.042*sin(p.y*12.+t)+.026*sin(26.*p.y);
float edge=abs(p.x+shake)-aperture*7.9*sqrt(max(.0,1.-pow(abs(p.y)/5.25,2.)));
edge=max(edge,abs(p.y)-5.25*min(1.,.04+aperture*4.));
if(edge<0. && aperture>0.)discard;
float noise=.17*n(p*1.5)+.1*n(p*4.)+.085*n(p*10.)+.045*n(p*22.)+.05*n(p*67.)+.067*n(p*148.);
vec2 u=(p+vec2(4.,-.8))*.105;
vec3 c=(vec3(.017,.041,.058)+vec3(.145,.26,.273)*exp(-dot(u,u)))*(1.+2.5*noise);
float d=max(0.,edge);
float fire=smoothstep(3.8,5.1,t)*(1.-smoothstep(10.,13.,t)*.61);
c+=fire*(vec3(1.,.53,.14)*(.49*exp(-d*2.1)+.72*exp(-d*10.))+vec3(1.,.96,.72)*exp(-d*45.)*1.7);
gl_FragColor=vec4(c,1.);}`,
    }),
    0,
    3,
    -5.7,
  );
  let built = false,
    beams;
  function garden() {
    built = true;
    add(
      plane(78, 39),
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader:
          glsl +
          `
varying vec3 q;uniform sampler2D tex;
float n(vec2 p){return texture2D(tex,p/1024.).r;}
void main(){
vec2 p=q.xy-vec2(11.,7.65);
float r=length(p);
float cloud=n(p*vec2(.55,2.1)+clockT*.08)*.55+n(p*vec2(1.7,5.))* .29+n(p*vec2(3.9,10.))*.16;
vec3 c=mix(vec3(1.,.72,.52),vec3(.23,.55,.68),smoothstep(3.,16.,q.y+cloud*3.-1.5));
c=mix(c,vec3(1.,.85,.74),smoothstep(.48,.84,cloud)*.69);
c+=vec3(1.,.7,.34)*(.54*exp(-r*.21)+.52*exp(-r*.8)+1.-smoothstep(1.06,1.14,r));
gl_FragColor=vec4(c,1.);}`,
      }),
      0,
      4,
      -30,
    );
    function layer(w, h, z, draw, x = 0, y = 0, res = 2560) {
      let map = canvas(res, Math.round((res * h) / w), (c, W, H) => {
        c.translate(W / 2, H);
        c.scale(W / w, -W / w);
        draw(c);
      });
      map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
      return add(
        plane(w, h),
        new T.MeshBasicMaterial({
          map,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
        x,
        y + h / 2,
        z,
      );
    }
    function dot(c, x, y, w, h, color, a = 0) {
      c.beginPath();
      c.ellipse(x, y, w, h, a, 0, PI * 2);
      c.fillStyle = color;
      c.fill();
    }
    for (let i = 0; i < 3; i++)
      layer(54, 13, -26 + i * 4, (c) => {
        let grad = c.createLinearGradient(0, 1, 0, 8);
        grad.addColorStop(0, "#ffdea4");
        grad.addColorStop(1, ["#ae8995", "#857e91", "#49767a"][i]);
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(-27, 0);
        for (let x = -27; x <= 27; x += 0.042) {
          let y =
            5.48 -
            0.92 * i +
            sin(x * 0.49 + i * 1.6) +
            0.69 * sin(x * 0.85 + i * 5) +
            0.23 * sin(x * 2.9) +
            R(0, 0.18);
          c.lineTo(x, y);
        }
        c.lineTo(27, 0);
        c.fill();
      });
    layer(42, 10, -16, (c) => {
      for (let x = -21; x < 21; x += R(0.33, 0.9)) {
        let h = R(2.4, 5.5) + 0.7 * cos(x * 1.5);
        c.fillStyle = "#645854";
        c.fillRect(x - 0.04, 0, 0.08, h);
        for (let k = 0; k < 200; k++) {
          let a = R(0, PI * 2),
            r = R(0, 0.51);
          dot(
            c,
            x + r * cos(a) * 0.58,
            h - 1.42 + sin(a) * r * 3.1,
            0.075,
            R(0.09, 0.31),
            rand() < 0.4 ? "#59766b" : "#758874",
          );
        }
      }
    });
    // Distant flower beds behind the moving meadow.
    layer(30, 5, -12.8, (c) => {
      for (let i = 0; i < 17000; i++) {
        let x = R(-15, 15),
          y = R(0.2, 3.38) + 0.42 * sin(x * 1.2) + 0.18 * cos(x * 2.21);
        dot(
          c,
          x,
          y,
          R(0.04, 0.21),
          R(0.06, 0.18),
          ["#395949", "#598044", "#a9b754", "#738f42", "#224f43"][i % 5],
        );
      }
      for (let i = 0; i < 1870; i++) {
        let x = R(-15, 15),
          y = R(0.7, 3.42) + 0.42 * sin(x * 1.2) + 0.18 * cos(x * 2.21);
        dot(
          c,
          x,
          y,
          0.036,
          0.034,
          ["#fff3b2", "#f99986", "#e5b3e4", "#ffcb50"][i % 4],
        );
      }
    });
    // Each tree is drawn on its own upright plane, with a branching silhouette.
    function cherry(x, z, flip, scale) {
      layer(
        12 * scale,
        10 * scale,
        z,
        (c) => {
          c.scale(scale * flip, scale);
          function limb(x, y, a, l, r, k) {
            let xx = x + l * cos(a),
              yy = y + l * sin(a);
            c.lineCap = "round";
            c.lineWidth = r;
            c.strokeStyle = "#4a323c";
            c.beginPath();
            c.moveTo(x, y);
            c.quadraticCurveTo(
              x + (xx - x) * 0.35 + R(-0.12, 0.12),
              y + (yy - y) * 0.6,
              xx,
              yy,
            );
            c.stroke();
            if (k > 0) {
              for (let j of [-1, 1])
                limb(
                  xx,
                  yy,
                  a + R(0.25, 0.68) * j,
                  l * R(0.61, 0.86),
                  r * 0.63,
                  k - 1,
                );
            } else {
              for (let i = 0; i < 170; i++) {
                let b = R(0, PI * 2),
                  d = Math.sqrt(rand()),
                  u = cos(b) * d * 0.78,
                  v = sin(b) * d * 0.54;
                let colors = [
                  "#8c425b",
                  "#c35e77",
                  "#ec8698",
                  "#ffb3af",
                  "#ffe0c4",
                  "#fff3db",
                ];
                dot(
                  c,
                  xx + u,
                  yy + v,
                  R(0.018, 0.083),
                  R(0.018, 0.067),
                  colors[
                    Math.max(
                      0,
                      Math.min(5, Math.floor(2.5 + 3.8 * v + R(-1.6, 1.6))),
                    )
                  ],
                  b,
                );
              }
            }
          }
          limb(-0.6, 0.02, 1.63, 2.95, 0.36, 5);
          limb(-0.63, 2.04, 1.08, 1.93, 0.19, 4);
        },
        x,
        0,
        1536,
      );
    }
    cherry(-7.3, -11, 1, 1.12);
    cherry(8.67, -12, -1, 1.22);
    cherry(-4.95, -15, 1, 0.61);
    layer(38, 3.8, -12.1, (c) => {
      let shade = c.createLinearGradient(0, 0, 0, 3.8);
      shade.addColorStop(0, "#122c2a");
      shade.addColorStop(0.36, "#173e32");
      shade.addColorStop(0.61, "#94a55296");
      shade.addColorStop(1, "#ffecaf00");
      c.fillStyle = shade;
      c.fillRect(-19, 0, 38, 3.8);
    });
    add(
      plane(34, 3),
      new T.MeshBasicMaterial({ color: 0x19342e, toneMapped: false }),
      0,
      -0.87,
      -6.5,
    );
    const floor = add(
      plane(42, 21),
      new T.MeshBasicMaterial({ color: 0x19392f }),
      0,
      0.63,
      -17,
    );
    floor.rotation.x = -PI / 2;
    // Instanced wildflowers, swaying at different frequencies across the garden.
    const instances = [];
    const stems = [];
    for (let i = 0; i < 4200; i++) {
      let x = R(-12, 12),
        z = R(-12.2, -6.1),
        y =
          R(0.93, 1.78) + 0.32 * sin(x * 1.47 + z * 0.4) + 0.24 * cos(z * 2.3);
      let size = R(0.034, 0.092),
        color = [0xffd675, 0xff9175, 0xffedcc, 0xf192b0, 0xcaa7f9][i % 5];
      stems.push([
        x,
        (y + 0.6) / 2,
        z,
        0.022,
        (y - 0.6) / 2,
        0.022,
        i % 2 ? 0x73893f : 0x295339,
      ]);
      for (let j = 0; j < 5; j++) {
        let a = j * PI * 0.4;
        instances.push([
          x + 0.64 * size * cos(a),
          y + 0.64 * size * sin(a),
          z,
          0.57 * size,
          0.59 * size,
          0.44 * size,
          color,
        ]);
      }
      instances.push([
        x,
        y,
        z + 0.03,
        0.45 * size,
        0.45 * size,
        0.4 * size,
        0xffac20,
      ]);
    }
    for (let i = 0; i < 3800; i++) {
      let x = R(-11, 11),
        z = R(-10, -5.95),
        h = R(0.28, 0.92) + 0.14 * sin(x * 2 + z);
      stems.push([
        x,
        0.58 + h * 0.5,
        z,
        R(0.035, 0.118),
        h * 0.57,
        0.035,
        i % 2 ? 0x94a944 : 0x41663c,
      ]);
    }
    for (let parts of [instances, stems]) {
      let m = new T.MeshBasicMaterial({ toneMapped: false });
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, uniforms);
        s.vertexShader =
          glsl +
          s.vertexShader.replace(
            "#include <project_vertex>",
            `
 vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
 mvPosition.x+=max(0.,mvPosition.y-.6)*.103*sin(clockT*2.1+mvPosition.x*1.3+mvPosition.z);
 gl_Position=projectionMatrix*modelViewMatrix*mvPosition;`,
          );
      };
      let group = new T.InstancedMesh(
        new T.IcosahedronGeometry(1, 0),
        m,
        parts.length,
      );
      let matrix = new T.Matrix4(),
        col = new T.Color();
      parts.forEach(([x, y, z, a, b, c, color], i) => {
        group.setMatrixAt(i, matrix.makeScale(a, b, c).setPosition(x, y, z));
        group.setColorAt(
          i,
          col
            .setHex(color)
            .multiplyScalar(
              R(0.46, 1.02) *
                (0.23 + 0.77 * T.MathUtils.smoothstep(y, 0.49, 1.68)),
            ),
        );
      });
      group.userData.decor = true;
      env.add(group);
    }
    let haze = add(
      plane(28, 12),
      new T.ShaderMaterial({
        vertexShader,
        transparent: true,
        depthWrite: false,
        fragmentShader: `
varying vec3 q;
void main(){
 float h=smoothstep(.15,2.1,q.y);
 float mist=exp(-pow(abs(q.y-2.85)*.65,2.));
 gl_FragColor=vec4(mix(vec3(.03,.13,.14),vec3(1.,.84,.64),h),.68*(1.-h)+.23*mist);}`,
      }),
      0,
      3,
      -5.85,
    );
    haze.renderOrder = 5;
    beams = add(
      plane(19, 13),
      new T.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader,
        fragmentShader:
          glsl +
          `
varying vec3 q;
void main(){
vec2 d=q.xy-vec2(4.66,5.28);
float a=atan(d.y,d.x),r=length(d);
float rays=pow(.5+.5*sin(37.*a+sin(13.*a+clockT*.23)*2.),6.)+.35*pow(.5+.5*sin(a*79.-clockT*.42),5.);
float light=(.39+.38*rays)*exp(-r*.63)+.08*rays*exp(-r*.2)*smoothstep(0.,3.,-d.y);
gl_FragColor=vec4(1.,.71,.32,light*smoothstep(.56,1.,aperture)*(1.-smoothstep(4.,8.,r)));}`,
      }),
      0,
      3,
      -4.7,
    );
    beams.renderOrder = 8;
  }
  const count = 135,
    swarm = new T.InstancedMesh(
      new T.SphereGeometry(1, 9, 6),
      new T.MeshStandardMaterial({
        color: 0xffced1,
        emissive: 0x552927,
        side: T.DoubleSide,
      }),
      count,
    );
  swarm.frustumCulled = false;
  swarm.userData.decor = true;
  env.add(swarm);
  const seeds = Array.from({ length: count }, () => [
    R(0, 20),
    R(0.47, 1.12),
    R(-5.3, 1.6),
    R(0.04, 0.119),
  ]);
  const dummy = new T.Object3D();
  function motes(t) {
    seeds.forEach(([a, s, z, r], i) => {
      let age = (t * s + a) % 14,
        x = age - 7,
        y = 6.9 - 0.43 * age + 0.41 * sin(2 * age + a);
      let k = Math.min(1, t * 0.34) * r * (i < 19 ? 1 : opening.value);
      dummy.position.set(x + 0.38 * cos(a + age), y, z + 0.4 * sin(age + a));
      dummy.rotation.set(2 * age + a, age * 1.41, age * 2.7 + a);
      dummy.scale.set(k, k * 0.52, k * 0.1);
      dummy.updateMatrix();
      swarm.setMatrixAt(i, dummy.matrix);
    });
    swarm.instanceMatrix.needsUpdate = true;
  }
  const $ = (id) => document.getElementById(id);
  let paused = false,
    last = 0,
    refresh = false;
  const heading = document.querySelector("h1"),
    label = document.querySelector("small"),
    pauseIcon = $("pause").innerHTML;
  function pause(v) {
    paused = v;
    $("pause").title = v ? "Reprendre" : "Pause";
    $("pause").innerHTML = v
      ? '<svg viewBox="0 0 24 24"><path d="M7 4l12 8-12 8Z"/></svg>'
      : pauseIcon;
  }
  function choose(v) {
    if (v && !built) garden();
    active.value = +v;
    env.visible = v;
    opening.value = wind.value = time.value = sun.intensity = 0;
    last = 0;
    refresh = true;
    heading.innerHTML = v ? "Le <i>Songe</i>" : "Les <i>Magnolias</i>";
    label.innerHTML = v
      ? "NATURE MORTE &nbsp; Nº 02"
      : "NATURE MORTE &nbsp; Nº 01";
    for (let id of ["still", "dream"]) {
      let on = v === (id === "dream");
      $(id).classList.toggle("on", on);
      $(id).setAttribute("aria-pressed", String(on));
    }
    $("transport").hidden = !v;
    pause(false);
    view(0);
  }
  $("dream").onclick = $("again").onclick = () => choose(true);
  $("still").onclick = () => choose(false);
  $("pause").onclick = () => pause(!paused);
  document.addEventListener("visibilitychange", () => (last = 0));
  return {
    get active() {
      return !!active.value;
    },
    update(now) {
      let dt = last ? Math.min(0.5, (now - last) / 1000) : 0;
      last = now;
      if (!active.value || paused) {
        let was = refresh;
        refresh = false;
        return was;
      }
      let t = (time.value += dt);
      opening.value = T.MathUtils.smootherstep(t, 4.85, 10.7);
      wind.value =
        T.MathUtils.smoothstep(t, 0, 2.4) *
        (0.82 +
          0.21 * sin(t * 1.37) +
          0.15 * sin(t * 0.71) +
          0.89 * Math.exp(-((t - 7) ** 2) / 3));
      sun.intensity =
        opening.value * 27 + 50 * Math.exp(-((t - 7.9) ** 2) / 1.9);
      motes(t);
      return true;
    },
  };
}
