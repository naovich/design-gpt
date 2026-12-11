import * as T from "three";
import data from "./motion.json";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
const $ = (s) => document.querySelector(s),
  film = $("video"),
  stage = $("#stage"),
  canvas = $("canvas"),
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
const scene = new T.Scene(),
  F = 850,
  cam = new T.PerspectiveCamera(
    (2 * Math.atan(512 / F) * 180) / Math.PI,
    9 / 16,
    0.01,
    30,
  ),
  ctrl = new OrbitControls(cam, canvas);
cam.position.z = 0;
ctrl.target.set(0, 0, -1.7);
ctrl.minDistance = 0.16;
ctrl.maxDistance = 4.5;
ctrl.update();
const { PI, sin, cos, min, max, sqrt, hypot } = Math,
  V = (...a) => new T.Vector3(...a),
  clamp = (v, l = 0, h = 1) => max(l, min(h, v)),
  mix = (a, b, t) => a + (b - a) * t;
const tex = new T.VideoTexture(film),
  uniforms = { source: { value: tex }, clay: { value: 0 } };
const material = new T.ShaderMaterial({
  side: T.DoubleSide,
  uniforms,
  vertexShader: `
attribute vec2 look;
varying vec3 norm;varying vec2 style;varying vec2 pixel;varying vec3 wp;
void main(){
 norm=normal;style=look;pixel=uv;wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`,
  fragmentShader: `
uniform sampler2D source; uniform float clay;
varying vec3 norm;varying vec2 style;varying vec2 pixel;varying vec3 wp;
void main(){
vec3 n=normalize(norm);
vec3 v=normalize(cameraPosition-wp);
if(dot(n,v)<0.)n=-n;
float facing=dot(n,normalize(-wp));
float light=.38+.52*max(0.,dot(n,normalize(vec3(-.6,.9,.55))))+.21*max(0.,dot(n,normalize(vec3(.8,.3,-.4))));
vec3 skin=vec3(.69,.46,.336);
float id=style.x;
vec3 base=id<.5?skin:id<1.5?vec3(.109,.088,.096):id<2.5?vec3(.123,.091,.077):id<3.5?vec3(.87,.75,.6):skin;
vec3 color=texture2D(source,clamp(pixel,vec2(.001),vec2(.999))).rgb;
float a=style.y*smoothstep(-.055,.33,facing)*smoothstep(0.,.012,pixel.y)*smoothstep(0.,.02,min(pixel.x,1.-pixel.x));
if(id>.5&&id<2.5)a*=1.-smoothstep(.26,.47,color.r);
if(id<.5)a*=smoothstep(.02,.12,color.r-color.b);
if(id>2.5&&id<3.5)a=0.;
float rim=pow(1.-abs(dot(n,v)),3.);
// Source-facing surfaces keep the recorded pigment across material seams.
float nearView=smoothstep(.94,.997,dot(v,normalize(-wp)));
float visible=step(.0001,pixel.y)*step(.0001,pixel.x)*step(pixel.x,.9999);
a=mix(a,visible,nearView);
vec3 c=mix(base*light+.043*rim,color,a);
if(clay>.5)c=vec3(.81,.8,.765)*light+rim*.09;
gl_FragColor=vec4(c,1.);
}`,
});
const g = new T.BufferGeometry(),
  actor = new T.Mesh(g, material);
actor.frustumCulled = false;
scene.add(actor);
const pos = new Float32Array(39000 * 3),
  uv = new Float32Array(39000 * 2),
  style = new Float32Array(39000 * 2),
  indices = [];
g.setAttribute("position", new T.BufferAttribute(pos, 3));
g.setAttribute("uv", new T.BufferAttribute(uv, 2));
g.setAttribute("look", new T.BufferAttribute(style, 2));
let depth,
  scale,
  N = 0,
  first = true;
// Pixel coordinates are unprojected onto anatomical cross sections in metres.
function pt(x, y, z, id = 0, w = 1) {
  const d = depth - z * scale,
    k = N++;
  pos[3 * k] = ((x - 288) * d) / F;
  pos[3 * k + 1] = ((512 - y) * d) / F;
  pos[3 * k + 2] = -d;
  uv[2 * k] = x / 576;
  uv[2 * k + 1] = 1 - y / 1024;
  style[2 * k] = id;
  style[2 * k + 1] = w;
  return k;
}
function grid(rows, cols, fn, wrap = true) {
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = N;
      fn(j, i / (wrap ? cols : cols - 1));
      if (first && j && (i || wrap)) {
        let l = i ? k - 1 : k + cols - 1;
        indices.push(l - cols, l, k, k, k - cols, l - cols);
      }
    }
}
function ring(rows, id, cols = 56, cut = 0) {
  grid(rows.length, cols, (j, t) => {
    const [x, y, z, rx, rz, w = 1] = rows[j],
      a = t * PI * 2,
      b = sin(a),
      c = cos(a);
    const notch =
      cut *
      max(0, 1 - Math.abs(b - 0.61) * 3.65) ** 0.58 *
      max(0, c) *
      clamp((j - rows.length + 4) / 3);
    pt(x + rx * b, y - notch, z + rz * c, id, w * clamp(c * 7 + 0.02));
  });
}
function tube(points, id, cols = 22) {
  grid(points.length, cols, (j, t) => {
    let [x, y, z, r, w = 1] = points[j],
      a = points[max(0, j - 1)],
      b = points[min(points.length - 1, j + 1)],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = hypot(dx, dy) || 1;
    let u = sin(t * PI * 2),
      v = cos(t * PI * 2);
    pt(
      x + (dy / l) * u * r,
      y - (dx / l) * u * r,
      z + v * r,
      id,
      w * clamp(v * 6),
    );
  });
}
function oval(x, y, z, w, h, d, id, weight = 1) {
  let rows = [];
  for (let j = 0; j <= 12; j++) {
    let a = PI * (j / 12 - 0.5);
    rows.push([x, y + h * sin(a), z, w * cos(a), d * cos(a), weight]);
  }
  ring(rows, id, 24);
}
function pose(i) {
  N = 0;
  const { face: f, hair, pose: p, hands, profile, arm, upper } = data.frames[i];
  const [S, top, dress, hem, c, r, b, rb, h, rh, k, rk, end, re] = profile;
  depth = (0.192 * F) / S + 0.11;
  scale = depth / F;
  const nose = f[3],
    chin = f[457],
    cx = f[30],
    cy = f[31],
    fx = f[456];
  for (let j = 0; j < 468; j++)
    pt(f[j * 3], f[j * 3 + 1], S * 0.419 - f[j * 3 + 2], 4);
  if (first)
    for (let [a, b, c] of data.tri) {
      let det =
        (f[3 * b] - f[3 * a]) * (f[3 * c + 1] - f[3 * a + 1]) -
        (f[3 * c] - f[3 * a]) * (f[3 * b + 1] - f[3 * a + 1]);
      if (det > 0) indices.push(a, c, b);
      else indices.push(a, b, c);
    }
  if (first) {
    for (let loop of [
      [
        33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161,
        246,
      ],
      [
        362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385,
        384, 398,
      ],
      [
        78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312,
        13, 82, 81, 80, 191,
      ],
    ]) {
      for (let k = 1; k < loop.length - 1; k++)
        indices.push(loop[0], loop[k], loop[k + 1]);
    }
  }
  const neck = (p[23] + p[25]) * 0.5,
    shoulder = (p[22] + p[24]) * 0.5;
  // Crown, back and swept side sections of hair.
  const hairRows = [[cx, top, 0, 1, 1]];
  for (let [j, t] of [
    0.07, 0.19, 0.36, 0.57, 0.79, 0.96, 1.12, 1.26,
  ].entries()) {
    let l = hair[2 * j],
      rr = hair[2 * j + 1];
    hairRows.push([
      (l + rr) / 2,
      top + (chin - top) * t,
      -S * (0.02 + 0.14 * t),
      (rr - l) / 2,
      S * [0.235, 0.35, 0.329, 0.285, 0.28, 0.255, 0.24, 0.23][j],
    ]);
  }
  hairRows.push([shoulder, neck + 0.24 * S, -S * 0.35, 0.7 * S, 0.26 * S]);
  // Smooth the outline, preserving the measured width at each level.
  const smoothRows = (rows) => {
    let out = [];
    for (let j = 0; j < rows.length - 1; j++) {
      let l = rows[max(0, j - 1)],
        a = rows[j],
        b = rows[j + 1],
        r = rows[min(rows.length - 1, j + 2)];
      out.push(
        a,
        a.map((x, k) => 0.5625 * (x + b[k]) - 0.0625 * (l[k] + r[k])),
      );
    }
    out.push(rows.at(-1));
    return out;
  };
  ring(smoothRows(smoothRows(hairRows)), 2);
  // Rounded forehead above the captured face and soft temple transitions.
  oval(cx, cy + 0.044 * S, 0.135 * S, 0.345 * S, 0.293 * S, 0.247 * S, 4);
  for (let sg of [-1, 1])
    oval(
      cx + sg * 0.387 * S,
      cy + 0.48 * S,
      0.073 * S,
      0.07 * S,
      0.142 * S,
      0.081 * S,
      0,
    );

  // Bridge from facial oval to hairline, with a solid cranium underneath.
  const outline = [
    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379,
    378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127,
    162, 21, 54, 103, 67, 109,
  ];
  grid(6, outline.length, (j, t) => {
    let ix = outline[Math.round(t * outline.length)] * 3,
      v = j / 5;
    pt(
      f[ix] + (f[ix] - cx) * v * 0.14,
      f[ix + 1] + (f[ix + 1] - (chin + cy) / 2) * v * 0.105,
      mix(S * 0.419 - f[ix + 2], -0.2 * S, v),
      4,
      1 - v * v,
    );
  });
  for (let sg of [-1, 1]) {
    let strands = [];
    for (let j = 0; j < 8; j++) {
      let [x, y, z, w] = hairRows[j + 1];
      strands.push([
        x + sg * w * [0.52, 0.72, 0.76, 0.81, 0.82, 0.82, 0.81, 0.81][j],
        y,
        S * [0.26, 0.322, 0.32, 0.26, 0.154, 0.12, 0.02, -0.08][j],
        S * [0.087, 0.116, 0.115, 0.112, 0.105, 0.094, 0.1, 0.085][j],
      ]);
    }
    tube(strands, 2);
    for (let m = 0; m < 8; m++)
      tube(
        strands.map(([x, y, z, d], j) => [
          x + sg * d * (0.1 + 0.14 * m + 0.25 * sin(j * 0.92 + m + i * 0.05)),
          y,
          z + d * 0.78,
          S * 0.0045,
          0,
        ]),
        2,
        6,
      );
  }
  // Neck, shoulder girdle and fitted dress.
  ring(
    [
      [fx, chin - 0.32 * S, 0, 0.26 * S, 0.26 * S],
      [fx, chin + 0.08 * S, 0, 0.263 * S, 0.235 * S],
      [shoulder, neck - 0.39 * S, 0, 0.294 * S, 0.24 * S],
      [shoulder, neck - 0.292 * S, 0, 0.53 * S, 0.319 * S],
      [shoulder, neck - 0.204 * S, 0, 0.84 * S, 0.35 * S],
      [shoulder, neck - 0.119 * S, 0, 0.94 * S, 0.397 * S],
      [shoulder, neck + 0.02 * S, 0, 0.98 * S, 0.47 * S],
      [c, dress - 0.02 * S, 0, r * 0.98, 0.584 * S],
      [c, dress + 0.19 * S, 0, r, 0.585 * S],
    ],
    0,
  );
  let waist = dress + 1.195 * S,
    waistX = mix(b, h, 0.27),
    wr = rb * 0.91;
  const dr = [
    [c, dress - 0.05 * S, 0, r * 0.86, 0.573 * S],
    [c, dress + 0.025 * S, 0, r * 0.95, 0.615 * S],
    [c, dress + 0.174 * S, 0, r * 0.986, 0.645 * S],
    [c, dress + 0.34 * S, 0, r, 0.667 * S],
    [c, dress + 0.51 * S, 0, r * 0.96, 0.615 * S],
    [c, dress + 0.647 * S, 0, r * 0.875, 0.54 * S],
    [b, dress + 0.81 * S, 0, rb, 0.48 * S],
    [waistX, waist, 0, wr, 0.438 * S],
    [mix(waistX, h, 0.33), dress + 1.42 * S, 0, wr * 1.04, 0.45 * S],
    [mix(waistX, h, 0.62), dress + 1.68 * S, 0, mix(wr, rh, 0.49), 0.5 * S],
    [h, dress + 2.2 * S, 0, rh, 0.569 * S],
    [k, dress + 2.68 * S, 0, rk, 0.565 * S],
    [end, hem - 0.46 * S, 0, re, 0.638 * S],
    [end, hem - 0.22 * S, 0, re * 0.987, 0.624 * S],
    [end, hem, 0, re * 0.973, 0.605 * S],
  ];
  // The skin shader samples the neckline to retain the curved edge.
  ring(dr, 1, 96, 0.5 * S);
  // Lining at the hem
  grid(2, 96, (j, t) => {
    const a = t * PI * 2,
      b = sin(a),
      c = cos(a);
    pt(
      end + j * re * 0.973 * b,
      hem -
        j * 0.5 * S * max(0, 1 - Math.abs(b - 0.61) * 3.65) ** 0.58 * max(0, c),
      j * 0.605 * S * c,
      1,
      0,
    );
  });
  for (let j = 0; j < 2; j++) {
    let sg = j * 2 - 1,
      idx = 12 - j,
      ex = p[(idx + 2) * 2],
      ey = p[(idx + 2) * 2 + 1],
      sx = p[idx * 2],
      sy = p[idx * 2 + 1];
    let hx = hands[j * 42],
      hy = hands[j * 42 + 1],
      z = clamp(min((i - 10) / 9, (98 - i) / 10)) * S * 0.61 + 0.09 * S;
    if (i < 14) {
      let t = clamp((11 - i) / 3);
      hx = mix(hx, j ? 650 : -77, t);
      hy = mix(hy, j ? 727 : 898, t);
    }
    let ax = sx + sg * 0.047 * S,
      ay = sy + 0.017 * S;
    const upLen = hypot(ex - ax, ey - ay) || 1;
    const topArm = [0.03, 0.22, 0.46, 0.69, 0.88].map((t, l) => {
      let off = upper[j * 10 + l * 2] * S,
        rr =
          S *
          ([0.203, 0.225, 0.217, 0.211, 0.19][l] + upper[j * 10 + l * 2 + 1]);
      return [
        mix(ax, ex, t) + (off * (ey - ay)) / upLen,
        mix(ay, ey, t) - (off * (ex - ax)) / upLen,
        t * 0.035 * S,
        rr,
      ];
    });
    let a = topArm[0][3];
    oval(topArm[0][0], topArm[0][1], 0.015 * S, a * 1.065, a * 1.075, a, 0);
    tube([...topArm, [ex, ey, 0.035 * S, 0.192 * S]], 0);
    oval(ex, ey, 0.035 * S, 0.194 * S, 0.193 * S, 0.18 * S, 0);
    const len = hypot(hx - ex, hy - ey) || 1;
    const arc = [0.03, 0.22, 0.46, 0.69, 0.86].map((t, l) => {
      let off = arm[j * 10 + l * 2] * S,
        rr =
          S * ([0.196, 0.204, 0.188, 0.162, 0.13][l] + arm[j * 10 + l * 2 + 1]);
      return [
        mix(ex, hx, t) + (off * (hy - ey)) / len,
        mix(ey, hy, t) - (off * (hx - ex)) / len,
        mix(0.035 * S, z, t),
        rr,
      ];
    });
    oval(arc[0][0], arc[0][1], 0.035 * S, 0.201 * S, 0.203 * S, 0.193 * S, 0);
    tube([...arc, [hx, hy, z, 0.126 * S]], 0);
    // Palms and articulated digits.
    let hand = (n) => [
      hands[j * 42 + 2 * n] + hx - hands[j * 42],
      hands[j * 42 + 2 * n + 1] + hy - hands[j * 42 + 1],
    ];
    let [px, py] = hand(9);
    oval(hx, hy, z, 0.124 * S, 0.127 * S, 0.124 * S, 0);
    tube(
      [
        [hx, hy, z, 0.118 * S],
        [mix(hx, px, 0.54), mix(hy, py, 0.54), z + 0.025 * S, 0.181 * S],
        [px, py, z + 0.04 * S, 0.168 * S],
      ],
      0,
    );
    for (let l = 0; l < 5; l++) {
      let points = [
        [mix(hx, px, 0.52), mix(hy, py, 0.52), z + 0.045 * S, 0.068 * S],
      ];
      for (let o = 0; o < 4; o++) {
        let [x, y] = hand(1 + l * 4 + o);
        points.push([
          x,
          y,
          z + S * (0.064 + 0.025 * sin(o)),
          S * [0.061, 0.05, 0.043, 0.033][o],
        ]);
      }
      let [x, y, zz] = points[4];
      points.push([
        x + (x - points[3][0]) * 0.13,
        y + (y - points[3][1]) * 0.13,
        zz,
        0.006 * S,
      ]);
      tube(points, 0, 12);
    }
    let knee = p[(26 - j) * 2],
      ky = max(hem + 1.04 * S, p[(26 - j) * 2 + 1]),
      tx = end + sg * re * 0.52;
    let lx = mix(tx, knee, 0.47);
    tube(
      [
        [tx, hem - 0.65 * S, -0.07 * S, 0.37 * S],
        [tx, hem - 0.3 * S, -0.054 * S, 0.397 * S],
        [mix(tx, lx, 0.38), hem, -0.043 * S, 0.403 * S],
        [lx, hem + 0.51 * S, 0.06 * S, 0.391 * S],
        [knee, ky, 0.1 * S, 0.301 * S],
        [knee, ky + 0.22 * S, 0.06 * S, 0.27 * S],
        [knee + sg * 0.045 * S, ky + 0.69 * S, 0, 0.282 * S],
        [knee + sg * 0.1 * S, ky + 1.86 * S, 0, 0.156 * S],
      ],
      0,
      36,
    );
    oval(
      knee + sg * 0.1 * S,
      ky + 1.96 * S,
      0.17 * S,
      0.173 * S,
      0.158 * S,
      0.39 * S,
      0,
      0,
    );
  }
  if (first) {
    g.setIndex(indices);
    first = false;
  }
  for (let key of ["position", "uv", "look"])
    g.attributes[key].needsUpdate = true;
  g.computeVertexNormals();
}
// Fixed set. Construct panel profiles in camera coordinates at surveyed depths.
function decor(points, c, detail = 0) {
  let geom = new T.BufferGeometry();
  geom.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      points.flatMap(([x, y, d]) => [
        ((x - 288) * d) / F,
        ((512 - y) * d) / F,
        -d,
      ]),
      3,
    ),
  );
  geom.setIndex([0, 1, 2, 2, 3, 0]);
  let m = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      tint: { value: V(...c).divideScalar(255) },
      detail: { value: detail },
      clay: uniforms.clay,
    },
    vertexShader: `varying vec3 world;void main(){world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float clay,detail;uniform vec3 tint; varying vec3 world;
 void main(){
 vec2 p=world.xy*850./(-world.z)*vec2(1.,-1.)+vec2(288.,512.);
 float v=length((p-vec2(220.,748.))/vec2(122.,208.));
 float ceiling=length((p-vec2(129.,222.))/vec2(164.,125.));
 float shade=smoothstep(80.,490.,p.x)*.158;
 float noise=fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.54);
 vec3 c=tint+shade*.73+vec3(.39,.227,.043)*exp(-v*v)+vec3(.2,.108,.028)*exp(-ceiling*ceiling);
 c+=vec3(.07,.063,.053)*exp(-pow(length((p-vec2(395.,619.))/vec2(240.,248.)),2.));
 c+=.012*(noise-.5);
 c-=detail*.048;
 float seam=abs(p.x-(265.-.006*(p.y-273.)));
 c-=.097*exp(-seam*.22)*smoothstep(269.,290.,p.y);
 c-=.098*exp(-abs(p.y-310.+p.x*.137)/18.)*(1.-smoothstep(249.,290.,p.y))*.65;
 c+=vec3(.143,.079,.024)*exp(-abs(p.x-223.+.043*(p.y-410.))*.137)*exp(-pow(abs(p.y-511.)/170.,2.));
 c+=.06*exp(-abs(p.y-375.+.096*p.x)*.46)*smoothstep(73.,138.,p.x)*(1.-smoothstep(206.,246.,p.x));
 gl_FragColor=vec4(mix(c,vec3(.26)+.47*c,clay),1.);
 }`,
  });
  scene.add(new T.Mesh(geom, m));
}
function quad(x1, y1, x2, y2, d, col) {
  decor(
    [
      [x1, y1, d],
      [x2, y1, d],
      [x2, y2, d],
      [x1, y2, d],
    ],
    col,
  );
}
quad(-4000, -2000, 4000, 3000, 4.4, [95, 77, 65]);
decor(
  [
    [-1800, -1600, 4.1],
    [1800, -1600, 4.1],
    [1800, 90, 4.1],
    [-1800, 575, 4.1],
  ],
  [108, 98, 90],
);
quad(-100, 414, 70, 421, 4.09, [72, 57, 45]);
quad(-100, 432, 70, 439, 4.09, [42, 33, 27]);
quad(-100, 919, 80, 926, 4.09, [51, 36, 26]);
quad(-100, 960, 90, 1170, 4.09, [75, 54, 38]);
function door(X, Y, W, H, lean, slant, d, col, panels) {
  const point = (u, v, z = 0) => [
    X + W * u + lean * v,
    Y + slant * u + H * v,
    d - 0.21 * u + z,
  ];
  const rect = (a, b, c, e, z) => [
    point(a, b, z),
    point(c, b, z),
    point(c, e, z),
    point(a, e, z),
  ];
  decor(rect(-0.026, -0.012, 1.024, 1.28, 0.087), [80, 67, 58]);
  decor(rect(0, 0, 1, 1.28, 0.056), col);
  for (let [a, b, c, e] of panels) {
    let outer = rect(a, b, c, e, 0.004),
      inner = rect(a + 0.035, b + 0.013, c - 0.035, e - 0.013, 0.03);
    for (let k = 0; k < 4; k++)
      decor(
        [outer[k], outer[(k + 1) % 4], inner[(k + 1) % 4], inner[k]],
        col,
        [0.72, -0.44, -0.58, -0.35][k],
      );
    decor(inner, col, 0.11);
  }
  for (let [a, b, c, e] of [
    [0, 0, 1, panels[0][1]],
    [0, 0, panels[0][0], 1.04],
    [panels[0][2], 0, 1, 1.28],
    [0, panels.at(-1)[3], 1, 1.28],
  ])
    decor(rect(a, b, c, e, 0), col);
}
door(
  77,
  301,
  191,
  782,
  -36,
  -24,
  3.8,
  [133, 111, 93],
  [
    [0.16, 0.038, 0.904, 0.106],
    [0.16, 0.14, 0.904, 0.36],
    [0.16, 0.377, 0.904, 0.846],
    [0.16, 0.878, 0.904, 0.972],
  ],
);
door(
  265,
  273,
  274,
  827,
  -4,
  -36,
  3.58,
  [129, 116, 104],
  [[0.158, 0.113, 0.799, 0.829]],
);
const ground = new T.Mesh(
  new T.PlaneGeometry(24, 22),
  new T.MeshBasicMaterial({ color: 0x684d39 }),
);
ground.rotation.x = -PI / 2;
ground.position.y = -2.76;
scene.add(ground);
scene.background = new T.Color(0x75665b);
let follow = false,
  mode = "shot",
  frame = -1,
  dirty = true,
  lastD = 0;
function reset() {
  follow = false;
  cam.position.set(0, 0, 0);
  ctrl.target.set(0, 0, -depth);
  ctrl.update();
  lastD = depth;
  dirty = true;
}
function size() {
  let { clientWidth: w, clientHeight: h } = stage;
  renderer.setPixelRatio(min(2, devicePixelRatio));
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  dirty = true;
}
new ResizeObserver(size).observe(stage);
ctrl.addEventListener("start", () => (follow = true));
ctrl.addEventListener("change", () => (dirty = true));
function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  uniforms.clay.value = +(m === "clay");
  document
    .querySelectorAll("[data-tab]")
    .forEach((x) => x.classList.toggle("sel", x.dataset.tab === m));
  reset();
  size();
}
for (let el of document.querySelectorAll("[data-tab]"))
  el.onclick = () => setMode(el.dataset.tab);
$("#reset").onclick = reset;
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("#sound").onclick = () => {
  film.muted = !film.muted;
  $("#sound").classList.toggle("muted", film.muted);
};
function play() {
  film.paused ? film.play() : film.pause();
}
$("#play").onclick = play;
film.onplay = () => document.body.classList.add("running");
film.onpause = () => document.body.classList.remove("running");
function seek(n) {
  film.currentTime = (clamp(n, 0, 120) + 0.15) / 24;
}
$("#range").oninput = (e) => {
  film.pause();
  seek(+e.target.value);
};
function step(d) {
  film.pause();
  seek(frame + d);
}
$("#prev").onclick = () => step(-1);
$("#next").onclick = () => step(1);
onkeydown = (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    play();
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    step(e.key === "ArrowRight" ? 1 : -1);
  } else if (e.key.toLowerCase() === "r") reset();
};
function update(n) {
  if (frame === n) return;
  frame = n;
  pose(n);
  if (!lastD) reset();
  else {
    let dz = lastD - depth;
    ctrl.target.z += dz;
    if (follow) cam.position.z += dz;
    lastD = depth;
  }
  $("#range").value = n;
  $("#range").style.setProperty("--pos", n / 1.2 + "%");
  $("#tc").textContent =
    "00:0" + Math.floor(n / 24) + ":" + String(n % 24).padStart(2, "0");
  $("#frame").textContent = String(n + 1).padStart(3, "0") + " / 121";
  dirty = true;
}
function sync(t, meta) {
  update(clamp(Math.round(meta.mediaTime * 24), 0, 120));
  film.requestVideoFrameCallback(sync);
}
if (film.requestVideoFrameCallback) film.requestVideoFrameCallback(sync);
film.onseeked = () => {
  if (film.paused) update(clamp(Math.floor(film.currentTime * 24), 0, 120));
  dirty = true;
};
film.onloadeddata = () => {
  dirty = true;
};
function draw() {
  if (!film.requestVideoFrameCallback)
    update(clamp(Math.floor(film.currentTime * 24), 0, 120));
  if (dirty && film.readyState >= 2) {
    renderer.render(scene, cam);
    dirty = false;
  }
  requestAnimationFrame(draw);
}
update(0);
setMode("shot");
draw();
film.play().catch(() => {});
