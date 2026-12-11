import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
let seed = 2937;
const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  R = (a, b) => a + (b - a) * rand(),
  pi = Math.PI,
  tau = 2 * pi,
  { sin, cos, pow } = Math,
  V = (...a) => new T.Vector3(...a),
  up = V(0, 1, 0);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.025, 90),
  renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.09;
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, {
  enableDamping: true,
  dampingFactor: 0.13,
  minDistance: 0.42,
  maxDistance: 42,
  maxPolarAngle: pi * 0.499,
  zoomSpeed: 1.15,
});
function canvas(w, h, draw, color = true) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  let t = new T.CanvasTexture(c);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function noise(n) {
  return canvas(
    n,
    n,
    (c, w, h) => {
      let a = c.createImageData(w, h);
      for (let i = 0; i < a.data.length; i += 4) {
        a.data[i] = a.data[i + 1] = a.data[i + 2] = rand() * 255;
        a.data[i + 3] = 255;
      }
      c.putImageData(a, 0, 0);
    },
    false,
  );
}
const grain = noise(1024);
const sky = new T.Mesh(
  new T.SphereGeometry(45, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { tex: { value: grain } },
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;uniform sampler2D tex;
float n(vec2 p){return texture2D(tex,p/1024.).r-.5;}
void main(){vec3 d=normalize(v);vec2 p=d.xy*vec2(1.,1.15);float g=exp(-5.*dot(p+vec2(.21,-.035),p+vec2(.21,-.035)));float f=.13*n(p*8.)+.10*n(p*16.)+.06*n(p*35.)+.06*n(p*78.)+.05*n(p*160.)+.035*n(p*480.)+.06*n(p*1750.);
gl_FragColor=vec4((vec3(.023,.055,.064)+vec3(.19,.325,.31)*g)*(1.+f*2.4),1.);}`,
  }),
);
scene.add(sky);
const mat = (color, opts = {}) =>
  new T.MeshStandardMaterial({ color, ...opts });
function mesh(g, m, p = V(), parent = scene) {
  let o = new T.Mesh(g, m);
  o.position.copy(p);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
const ball = new T.SphereGeometry(1, 40, 28);
function oval(p, x, y, z, m, parent) {
  let o = mesh(ball, m, p, parent);
  o.scale.set(x, y, z);
  return o;
}
function line(points, r, m, parent = scene) {
  return mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points),
      Math.max(10, points.length * 2),
      r,
      7,
    ),
    m,
    V(),
    parent,
  );
}
function lathe(points, m, p, curve = false, parent) {
  let pts = points.map(([r, y]) => new T.Vector2(r, y));
  if (curve) pts = new T.SplineCurve(pts).getPoints(190);
  let geo = new T.LatheGeometry(pts, 192);
  if (curve)
    for (let i = 0; i < geo.attributes.uv.count; i++)
      geo.attributes.uv.setY(i, geo.attributes.position.getY(i) / 3.2);
  return mesh(geo, m, p, parent);
}
const env = canvas(1024, 512, (c) => {
  c.fillStyle = "#252828";
  c.fillRect(0, 0, 1024, 512);
  c.fillStyle = "#70442c";
  c.fillRect(0, 300, 1024, 190);
  for (let [x, y, w, h, col] of [
    [255, 80, 120, 190, "#fff4de"],
    [685, 150, 35, 110, "#ffdea4"],
    [920, 60, 98, 150, "#d7eaff"],
  ]) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
    c.fillStyle = "#323330";
    c.fillRect(x + w * 0.6, y, 4, h);
    c.fillRect(x, y + h * 0.55, w, 5);
  }
});
env.mapping = T.EquirectangularReflectionMapping;
scene.environment = env;
scene.environmentIntensity = 0.55;
scene.add(new T.HemisphereLight(0xfff6ee, 0xeca17e, 0.48));
function light(pos, color, intensity, shadow) {
  let l = new T.DirectionalLight(color, intensity);
  l.position.copy(pos);
  l.target.position.y = 2;
  scene.add(l, l.target);
  if (shadow) {
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    Object.assign(l.shadow.camera, {
      left: -5,
      right: 5,
      bottom: -5,
      top: 5,
      near: 0.1,
      far: 25,
    });
    l.shadow.normalBias = 0.012;
    l.shadow.bias = -0.00015;
  }
  return l;
}
light(V(-6, 10, 5), 0xffead2, 2.38, true);
light(V(3, 6, -5), 0xffdda4, 1.52);
light(V(5, 4, 4), 0xc0e2ff, 0.47);
const gold = mat(0xe4a343, {
    metalness: 0.84,
    roughness: 0.245,
    envMapIntensity: 2.5,
  }),
  ink = mat(0x102961, { roughness: 0.22 });
function china(c, w, h) {
  c.scale(2, 2);
  c.fillStyle = "#f9f4de";
  c.fillRect(0, 0, 2048, 1024);
  let dark = "#0c2964",
    blue = "#174994",
    pale = "#7799bc",
    cream = "#fff9df",
    ochre = "#b78032";
  function path(d, fill, stroke = dark, l = 1.7) {
    let q = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(q);
    }
    if (stroke) {
      c.lineWidth = l;
      c.strokeStyle = stroke;
      c.stroke(q);
    }
  }
  function local(x, y, a, s, f) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(s, s);
    f();
    c.restore();
  }
  function leaf(x, y, a, s) {
    local(x, y, a, s, () => {
      path("M0 0Q-25 -37 5 -67Q23 -24 0 0", rand() < 0.5 ? blue : dark);
      path("M0 0Q-3 -38 5 -62", 0, cream, 1.1);
      for (let j = 12; j < 51; j += 7)
        path("M0 " + -j + "l-7 -10m7 10l8 -8", 0, pale, 1);
    });
  }
  function flower(x, y, s) {
    local(x, y, rand(), s, () => {
      for (let k = 0; k < 4; k++) {
        let n = 12 - k * 2;
        for (let i = 0; i < n; i++)
          local(0, 0, tau * (i / n + k * 0.13), 1 - k * 0.19, () => {
            path(
              "M0 0C-12 -22 -46 -64 -24 -81 Q-18 -93 -8 -88Q3 -103 13 -89Q37 -91 31 -61 Q28 -32 0 0",
              k % 2 ? cream : blue,
              dark,
              2.5,
            );
            for (let j = -4; j <= 4; j++)
              path(
                "M0 -10Q" + j * 6 + " -50 " + j * 5 + " " + R(-82, -57),
                0,
                k % 2 ? blue : cream,
                R(0.75, 2),
              );
          });
      }
      for (let i = 0; i < 18; i++)
        local(0, 0, i * 2.4, 1, () => {
          c.fillStyle = ochre;
          c.beginPath();
          c.arc(0, i, 2.7, 0, tau);
          c.fill();
        });
    });
  }
  for (let j = -1; j < 5; j++)
    local(j * 512, 0, 0, 1, () => {
      for (let [x, y, a, s] of [
        [95, 585, -0.6, 1],
        [254, 714, 1.5, 0.9],
        [377, 524, 0.78, 0.85],
        [185, 427, 2.3, 0.65],
        [434, 800, -1, 0.54],
      ]) {
        local(x, y, a, s, () => {
          path(
            "M0 0C80 -190 230 -65 154 1 C103 42 79 -48 127 -44Q152 -43 143 -25",
            0,
            blue,
            4,
          );
          for (let i = 0; i < 8; i++) {
            let t = (i / 8) * 2.85;
            leaf(104 - 79 * cos(t), -77 * sin(t), t - 1.6, R(0.52, 1));
          }
        });
      }
      let old = seed;
      for (let [x, y, a, l] of [
        [100, 565, -0.5, 160],
        [100, 590, 2.76, 224],
        [250, 718, -1.62, 180],
        [250, 715, 0.06, 218],
        [365, 520, 2.78, 215],
        [365, 520, -1.25, 172],
        [185, 427, 1.72, 100],
        [415, 795, 1.69, 180],
        [55, 530, -0.05, 123],
        [465, 658, 0.5, 189],
      ]) {
        local(x, y, a, 1, () => {
          path("M0 0Q-50 " + -l * 0.6 + " 0 " + -l, 0, blue, 3);
          for (let k = 1; k < 6; k++) {
            let v = k / 6;
            leaf(
              -100 * v * (1 - v),
              -v * l,
              (k % 2 ? 1 : -1) * R(0.5, 1.25),
              R(0.68, 1.19),
            );
          }
          leaf(0, -l, 0.53, 0.78);
          local(0, -l, 0, 1, () => {
            for (let k = 0; k < 6; k++)
              local(0, 0, (k * pi) / 3, 1, () => {
                path("M0 0Q-12 -20 0 -21 Q12 -20 0 0", cream, blue, 2);
              });
            c.fillStyle = ochre;
            c.beginPath();
            c.arc(0, 0, 5, 0, tau);
            c.fill();
          });
        });
      }
      seed = old;
      flower(95, 585, 1.19);
      flower(259, 723, 0.85);
      flower(380, 526, 0.94);
      flower(181, 410, 0.57);
      flower(440, 805, 0.54);
    });
  function band(y, d, color) {
    c.fillStyle = color;
    c.fillRect(0, y, 2048, d);
  }
  for (let [y, d] of [
    [6, 39],
    [210, 25],
    [308, 29],
    [865, 27],
    [972, 39],
  ]) {
    band(y, d, dark);
    for (let i = 0; i < 64; i++)
      local(i * 32, y, 0, 1, () =>
        path(
          "M0 2H30V" + (d - 4) + "H6V7H23V" + (d - 10) + "H13",
          0,
          cream,
          2.5,
        ),
      );
    for (let a of [y - 6, y + d + 4]) band(a, 2, ochre);
  }
  for (let i = 0; i < 32; i++)
    local(i * 64, 0, 0, 1, () => {
      path("M0 961 Q-45 932 0 902Q45 932 0 961", blue);
      path("M0 953Q-29 930 0 912Q29 930 0 953", cream);
      leaf(0, 949, 0, 0.43);
      for (let y of [259, 341])
        path("M-32 " + y + "q32 86 64 0q-32 58 -64 0", blue);
    });
  for (let i = 0; i < 16; i++)
    local(i * 128, 0, 0, 1, () => {
      path("M0 205Q-56 147 0 54Q56 147 0 205", blue);
      path("M0 193Q-35 144 0 73Q35 144 0 193", cream);
      leaf(0, 183, 0, 1.18);
      flower(64, 130, 0.42);
      leaf(63, 80, 0.5, 0.5);
      leaf(64, 172, 3.8, 0.53);
    });
  let a = c.getImageData(0, 0, w, h);
  for (let i = 0; i < a.data.length; i += 4) {
    let v = R(-8, 6);
    for (let j = 0; j < 3; j++) a.data[i + j] += v;
  }
  c.putImageData(a, 0, 0);
}
let glaze = new T.MeshPhysicalMaterial({
  map: canvas(4096, 2048, china),
  roughness: 0.26,
  clearcoat: 1,
  clearcoatRoughness: 0.14,
  bumpMap: grain,
  bumpScale: 0.001,
});
const base = V(-0.72, 0, 0);
lathe(
  [
    [0, 0],
    [0.54, 0],
    [0.59, 0.04],
    [0.58, 0.12],
    [0.54, 0.16],
    [0.73, 0.34],
    [0.94, 0.69],
    [1.045, 1.12],
    [1.02, 1.52],
    [0.87, 1.88],
    [0.62, 2.14],
    [0.42, 2.34],
    [0.353, 2.59],
    [0.374, 2.93],
    [0.44, 3.09],
    [0.516, 3.16],
    [0.51, 3.19],
    [0.48, 3.19],
    [0.41, 3.11],
    [0.335, 2.92],
    [0.31, 2.6],
    [0.39, 2.31],
    [0, 2.25],
  ],
  glaze,
  base,
  true,
);
function ring(p, y, r, d, m = gold, parent) {
  let o = mesh(
    new T.TorusGeometry(r, d, 12, 192),
    m,
    p.clone().add(V(0, y, 0)),
    parent,
  );
  o.rotation.x = pi / 2;
  return o;
}
for (let [y, r, d] of [
  [0.055, 0.588, 0.019],
  [0.13, 0.572, 0.011],
  [2.28, 0.47, 0.013],
  [2.47, 0.374, 0.012],
  [3.065, 0.431, 0.01],
  [3.18, 0.505, 0.022],
])
  ring(base, y, r, d);
function grid(n, m, fn) {
  let pos = [],
    colors = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      let [p, c] = fn(i / n, j / m),
        k = j * (n + 1) + i;
      pos.push(...p);
      colors.push(...c);
      uv.push(i / n, j / m);
      if (j * i) idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
    }
  let g = new T.BufferGeometry();
  for (let [n, a, s] of [
    ["position", pos, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(n, new T.Float32BufferAttribute(a, s));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const bark = mat(0x482519, { bumpMap: grain, bumpScale: 0.035 }),
  sep = mat(0x626327),
  twig = mat(0x76442a);
let petals = [],
  leaves = [],
  stamens = [],
  fallen = [];
function align(p, dir) {
  return new T.Matrix4().compose(
    p,
    new T.Quaternion().setFromUnitVectors(up, dir.clone().normalize()),
    V(1, 1, 1),
  );
}
function blade(p, dir, L, roll = 0, width = 0.22) {
  let t = align(p, dir).multiply(new T.Matrix4().makeRotationY(roll)),
    bend = R(-0.26, 0.24),
    col = new T.Color(rand() < 0.45 ? 0x557039 : 0x385528);
  leaves.push(
    grid(12, 28, (u, v) => {
      let x = 2 * u - 1,
        w = pow(sin(pi * v), 0.82) * width;
      return [
        V(
          x * w * L,
          v * L,
          L *
            (bend * v * v +
              w *
                (0.34 * Math.abs(x) +
                  0.46 * x * sin(4 * v) +
                  0.07 * sin(13 * v))),
        ),
        x === 0
          ? new T.Color(0x859044)
          : col
              .clone()
              .multiplyScalar(
                0.52 + 0.65 * v + 0.15 * sin(v * 64 - Math.abs(x) * 6),
              ),
      ];
    }).applyMatrix4(t),
  );
}
function bloom(p, dir, L, open = 1) {
  let t = align(p, dir),
    start = R(0, tau);
  oval(p, 0.135 * L, 0.16 * L, 0.135 * L, sep);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 4; i++) {
      let a = start + (i * pi) / 2 + k * 2.39,
        ang = ([1.37, 0.91, 0.48][k] + R(-0.23, 0.23)) * open,
        sz = L * R(0.87, 1.1) * (1 - 0.105 * k),
        width = R(0.3, 0.43) * (open < 0.4 ? 0.62 : 1),
        twist = R(-0.15, 0.15),
        tint = new T.Color(k === 0 ? 0xb83957 : 0xd36876),
        tip = new T.Color(rand() < 0.4 ? 0xffeadc : 0xfff8ea);
      petals.push(
        grid(16, 24, (u, v) => {
          let x = u * 2 - 1,
            w = pow(sin(pi * pow(v, 1.28)), 0.61) * width,
            angle = ang * (0.68 + 0.46 * v) + twist * x * v * sin(pi * v);
          let r =
              0.035 +
              sin(angle) * v -
              w * x * x * 0.53 +
              0.055 * sin(pi * v) +
              0.012 * v * v * sin(7 * x + a) * w,
            y = cos(angle) * v + 0.045 * sin(v * pi) + 0.026 * v * x * w;
          let col = tint
            .clone()
            .lerp(tip, Math.min(1, pow(v, 0.61) * 1.46 + 0.12 * x * x))
            .multiplyScalar(
              (0.58 + 0.49 * v + 0.14 * x * x) *
                (1 + 0.025 * sin(x * 38 + v * 5)),
            );
          return [
            V(
              cos(a) * r - sin(a) * x * w,
              y,
              sin(a) * r + cos(a) * x * w,
            ).multiplyScalar(sz),
            col,
          ];
        }).applyMatrix4(t),
      );
    }
  if (open > 0.5)
    for (let i = 0; i < 61; i++) {
      let h = i / 61,
        a = i * 2.4,
        r = (0.135 - 0.086 * h) * L;
      stamens.push(
        new T.SphereGeometry(1, 6, 5)
          .scale(0.018 * L, 0.067 * L, 0.019 * L)
          .rotateZ(-0.62)
          .rotateY(-a)
          .translate(r * cos(a), L * (0.126 + h * 0.24), r * sin(a))
          .applyMatrix4(t),
      );
    }
}
function branch(arr, r = 0.055) {
  let points = arr.map((a) => V(...a)),
    curve = new T.CatmullRomCurve3(points),
    g = new T.TubeGeometry(curve, 48, r, 10);
  let pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let v = Math.floor(i / 11) / 48,
      p = curve.getPointAt(v),
      q = V()
        .fromBufferAttribute(pos, i)
        .lerp(p, v * 0.68 + R(-0.06, 0.06));
    pos.setXYZ(i, ...q);
  }
  mesh(g, bark);
  for (let p of points.slice(1, -1)) oval(p, r * 0.92, r * 1.35, r * 0.9, bark);
  return points.at(-1);
}
let A = [-0.75, 2.6, 0],
  B = [-0.45, 3.54, 0.02],
  C = [-1.42, 3.94, 0.04],
  D = [-0.14, 4.52, -0.18],
  E = [0.64, 4.01, 0.22];
let flowerData = [
  [
    [
      A,
      [-0.62, 3.2, 0],
      B,
      [-0.37, 4.1, -0.12],
      D,
      [0.3, 5.04, -0.2],
      [0.39, 5.58, -0.34],
    ],
    [0.28, 1, 0.25],
    0.69,
    0.75,
  ],
  [
    [A, [-0.91, 3.24, 0], C, [-1.88, 4.13, 0.14], [-2.37, 4.31, 0.27]],
    [-0.43, 0.78, 0.85],
    0.76,
    1.04,
  ],
  [
    [
      A,
      [-0.59, 3.24, 0.11],
      B,
      [0.03, 3.73, 0.1],
      E,
      [1.26, 4.13, 0.16],
      [1.68, 4.57, 0.14],
    ],
    [0.57, 0.75, 0.66],
    0.7,
    0.96,
  ],
  [
    [C, [-1.57, 4.45, -0.18], [-1.48, 4.98, -0.21], [-1.78, 5.35, -0.28]],
    [-0.52, 1, 0.09],
    0.56,
    0.54,
  ],
  [[B, [-0.91, 3.86, 0.42], [-1.06, 4.22, 0.66]], [-0.08, 0.23, 1], 0.72, 1.13],
  [[D, [-0.57, 4.91, 0.03], [-0.48, 5.23, 0.22]], [-0.52, 0.62, 0.7], 0.52, 1],
  [[E, [0.92, 3.84, 0.5], [1.21, 3.64, 0.77]], [0.86, -0.24, 0.7], 0.51, 0.94],
  [
    [C, [-1.94, 3.79, 0.38], [-2.05, 3.47, 0.56]],
    [-0.58, -0.44, 0.55],
    0.45,
    0.64,
  ],
  [
    [
      [1.26, 4.13, 0.16],
      [1.99, 4.21, 0.04],
      [2.5, 4.39, -0.07],
    ],
    [0.9, 0.45, 0],
    0.4,
    0.22,
  ],
  [
    [
      [0.3, 5.04, -0.2],
      [0.9, 5.31, -0.34],
      [1.28, 5.72, -0.44],
    ],
    [0.58, 0.9, 0.03],
    0.4,
    0.26,
  ],
  [
    [
      [-1.88, 4.13, 0.14],
      [-2.66, 4, -0.17],
      [-3.13, 4.1, -0.24],
    ],
    [-0.7, 0.35, 0.1],
    0.41,
    0.28,
  ],
  [
    [
      [-1.57, 4.45, -0.18],
      [-2.07, 4.85, -0.45],
      [-2.47, 5.12, -0.54],
    ],
    [-0.65, 0.91, -0.16],
    0.35,
    0.17,
  ],
];
flowerData.forEach(([arr, d, L, o], i) => {
  let p = branch(arr, i < 3 ? 0.067 : 0.037);
  bloom(p, V(...d), L, o);
  for (let j = 0; j < 3; j++) {
    let q = p.clone().lerp(V(...arr.at(-2)), R(0.14, 0.74));
    blade(
      q,
      V(R(-1, 1), R(-0.9, 0.75), R(-0.6, 0.6)),
      R(0.39, 0.84),
      R(0, tau),
    );
  }
});
for (let [p, d] of [
  [B, [-1, -1, 1]],
  [E, [0.2, 1, -0.5]],
  [D, [1, 0.27, 0]],
  [C, [-1, -0.86, 0.36]],
  [
    [-0.86, 3.42, 0.12],
    [-0.27, -1, 1],
  ],
])
  blade(V(...p), V(...d), 0.87, 1);
for (let [x, z, a, l] of [
  [-0.94, 1.52, 1, 0.53],
  [1.45, 1.78, -1, 0.49],
  [1.96, 1.57, 1.7, 0.33],
  [-3.25, 0.84, -1, 0.37],
  [0.12, 1.66, 2, 0.34],
]) {
  fallen.push([x + 0.43 * l * sin(a), z + 0.43 * l * cos(a), a, l]);
  petals.push(
    grid(16, 22, (u, v) => {
      let w = pow(sin(v * pi), 0.64),
        b = 2 * u - 1;
      return [
        V(b * w * 0.19, 0.005 + 0.063 * b * b * w + 0.079 * v ** 4, l * v)
          .applyAxisAngle(up, a)
          .add(V(x, 0, z)),
        new T.Color(0xc15068).lerp(new T.Color(0xffeddb), w),
      ];
    }),
  );
}
const flowersMesh = mesh(
  mergeGeometries(petals),
  mat(0xffffff, {
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.48,
    emissive: 0x301916,
  }),
);
const pollenMesh = mesh(mergeGeometries(stamens), mat(0xffb52a));
let wood = canvas(2048, 2048, (c, w, h) => {
  let a = c.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    let b = R(-4, 4);
    for (let x = 0; x < w; x++) {
      let v =
          y +
          9 * sin(x * 0.006 + y * 0.017) +
          2 * sin(0.025 * x + 0.03 * y) +
          12 * sin(0.008 * y + 0.003 * x),
        k =
          b +
          R(-6, 6) +
          7 * sin(v * 0.31) +
          5 * sin(v * 1.3) +
          4 * sin(0.04 * v) +
          6 * sin(v * 0.11) +
          4 * sin(v * 3),
        i = (y * w + x) * 4;
      a.data.set([88 + k, 49 + 0.72 * k, 30 + 0.49 * k, 255], i);
    }
  }
  c.putImageData(a, 0, 0);
});
wood.repeat.set(2, 2);
let table = mat(0xffffff, {
  map: wood,
  bumpMap: wood,
  bumpScale: 0.012,
  roughness: 0.62,
  envMapIntensity: 0.22,
});
table.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 board;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n board=position;",
    );
  shader.fragmentShader =
    "varying vec3 board;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
vec2 xy=board.xz*vec2(.195,.242)+vec2(.19,-.12);
float falloff=.06+.94*exp(-1.35*dot(xy,xy));
outgoingLight*=falloff;
#include <opaque_fragment>`,
    );
};
mesh(
  new T.CylinderGeometry(10.2, 10.2, 1.8, 192),
  table,
  V(0, -0.901, 0),
).rotation.y = -0.32;
let shade = canvas(256, 256, (c) => {
  let g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let [n, o] of [
    [0, 1],
    [0.33, 0.82],
    [0.56, 0.32],
    [0.79, 0.09],
    [1, 0],
  ])
    g.addColorStop(n, "rgba(15,4,0," + o + ")");
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
});
function ao(x, z, w, d, a = 1, y = 0.003) {
  let o = mesh(
    new T.PlaneGeometry(2 * w, 2 * d),
    new T.MeshBasicMaterial({
      map: shade,
      transparent: true,
      opacity: a,
      depthWrite: false,
    }),
    V(x, y, z),
  );
  o.rotation.x = -pi / 2;
  o.castShadow = o.receiveShadow = false;
  return o;
}
for (let [x, z, a, l] of fallen) ao(x, z, 0.265, l * 0.86, 0.62).rotateZ(a);
ao(-0.72, 0, 1.52, 1.4);
ao(-0.72, 0, 1.07, 1.07);
ao(1.74, 0, 1.66, 1.29);
ao(1.74, 0, 1, 1);
let brass = mat(0xb57931, {
    roughness: 0.32,
    metalness: 0.86,
    envMapIntensity: 2.1,
    bumpMap: grain,
    bumpScale: 0.007,
  }),
  bp = V(1.74, 0, 0);
lathe(
  [
    [0, 0],
    [0.52, 0],
    [0.54, 0.06],
    [0.4, 0.1],
    [0.31, 0.2],
    [0.39, 0.24],
    [0.64, 0.3],
    [0.86, 0.42],
    [1.07, 0.62],
    [1.12, 0.73],
    [1.08, 0.72],
    [0.98, 0.59],
    [0.8, 0.46],
    [0.56, 0.36],
    [0, 0.32],
  ],
  brass,
  bp,
);
for (let [y, r, d] of [
  [0.06, 0.53, 0.024],
  [0.16, 0.35, 0.024],
  [0.31, 0.65, 0.014],
  [0.6, 1.05, 0.014],
  [0.71, 1.11, 0.029],
])
  ring(bp, y, r, d);
for (let i = 0; i < 88; i++) {
  let a = (tau * i) / 88;
  oval(
    V(1.74 + cos(a) * 1.088, 0.656, sin(a) * 1.088),
    0.033,
    0.033,
    0.033,
    gold,
  );
}
let rind = canvas(
  1024,
  512,
  (c, w, h) => {
    c.fillStyle = "#bababa";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 32000; i++) {
      let x = R(0, w),
        y = R(0, h),
        r = R(0.45, 2.3);
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fillStyle = "rgba(20,20,20," + R(0.15, 0.83) + ")";
      c.fill();
    }
  },
  false,
);
let peel = canvas(1024, 512, (c, w, h) => {
  c.fillStyle = "#fff4c9";
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 52000; i++) {
    let x = R(0, w),
      y = R(0, h),
      r = R(0.5, 2.6);
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = rand() < 0.7 ? "#cc500929" : "#ffffff65";
    c.fill();
  }
});
let fruit = new T.SphereGeometry(1, 144, 96),
  fp = fruit.attributes.position;
for (let i = 0; i < fp.count; i++) {
  let v = V().fromBufferAttribute(fp, i),
    a = Math.atan2(v.z, v.x),
    r = Math.hypot(v.x, v.z);
  v.multiplyScalar(
    1 +
      0.007 * sin(9 * a) * r +
      0.006 * sin(22 * v.y) * sin(8 * a) * r +
      0.003 * rand(),
  );
  v.y *= 1 - 0.106 * Math.exp(-32 * r * r);
  fp.setXYZ(i, ...v);
}
fruit.computeVertexNormals();
const neighbors = [];
function shadeFruit() {
  for (let [obj, p, r] of neighbors) {
    let g = (obj.geometry = fruit.clone()),
      colors = [];
    for (let i = 0; i < fp.count; i++) {
      let v = V().fromBufferAttribute(fp, i).multiply(obj.scale).add(p);
      let f = 1 - 0.78 * Math.exp(-10 * Math.max(0, v.y));
      if (p.y > 0.6 && p.y < 1)
        f *= 0.18 + 0.82 * T.MathUtils.smoothstep(v.y, 0.43, 0.84);
      for (let [, q, d] of neighbors)
        if (p !== q)
          f *= 1 - 0.76 * Math.exp(-11 * Math.max(0, v.distanceTo(q) - d));
      colors.push(f, f, f);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    obj.material.vertexColors = true;
  }
}

function orange(x, y, z, r, leaf = false) {
  if (y < 0.55) y = r * 0.862;
  let p = V(x, y, z),
    m = mat(rand() > 0.45 ? 0xff7105 : 0xff8909, {
      map: peel,
      bumpMap: rind,
      bumpScale: 0.032,
      roughness: 0.47,
    });
  let obj = mesh(fruit, m, p);
  obj.scale.set(r, r * 0.936, r);
  neighbors.push([obj, p, r]);
  let q = p.clone().add(V(0, r * 0.845, 0));
  oval(q, 0.058, 0.031, 0.058, sep);
  for (let i = 0; i < 6; i++)
    oval(
      q.clone().add(V(0.048 * cos(i * 1.047), 0.005, 0.048 * sin(i * 1.047))),
      0.071,
      0.014,
      0.026,
      sep,
    ).rotation.y = -i * 1.047;
  if (leaf) {
    line(
      [
        q,
        q.clone().add(V(-0.06, 0.08, 0)),
        q.clone().add(V(-0.16, 0.12, 0.02)),
      ],
      0.02,
      twig,
    );
    blade(q.clone().add(V(-0.1, 0.1, 0)), V(-1, -0.38, 0.35), 0.76, 0.85);
    blade(q, V(0.9, 0.26, -0.2), 0.52, -0.65);
  }
  if (y < 0.55) {
    ao(x, z, r * 1.63, r * 1.53);
    ao(x, z, r, r);
  }
}
orange(1.24, 0.806, 0.07, 0.45);
orange(2.05, 0.837, 0.38, 0.48, true);
orange(2.18, 0.846, -0.46, 0.46);
orange(1.49, 0.86, -0.59, 0.41);
orange(1.69, 1.54, -0.17, 0.43, true);
orange(-2.39, 0.466, 0.49, 0.5, true);
orange(-2.84, 0.39, -0.18, 0.42);
orange(2.94, 0.37, 0.77, 0.396);
shadeFruit();
blade(V(2.95, 0.05, 0.91), V(0.9, 0.09, 0.63), 0.79, 1.44);
const leafMesh = mesh(
  mergeGeometries(leaves),
  mat(0xffffff, {
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.51,
    emissive: 0x090d02,
  }),
);
let citrus = canvas(1024, 1024, (c) => {
  c.translate(512, 512);
  c.fillStyle = "#ff8708";
  c.fillRect(-512, -512, 1024, 1024);
  function dot(r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fill();
  }
  dot(488, "#ffecb4");
  dot(448, "#ffd77b");
  for (let i = 0; i < 10; i++) {
    c.rotate(tau / 10);
    c.fillStyle = "#ff8105";
    c.beginPath();
    c.arc(0, 0, R(417, 442), 0.012, 0.618);
    c.lineTo(35, 12);
    c.fill();
    for (let j = 0; j < 620; j++) {
      c.save();
      c.rotate(R(0.02, 0.603));
      let x = R(68, 410);
      c.fillStyle = ["#ffe48577", "#ff49044a", "#ffbb2199", "#fffcce70"][j % 4];
      c.beginPath();
      c.ellipse(x, 0, R(6, 23), R(1, 5), R(-0.25, 0.25), 0, tau);
      c.fill();
      c.restore();
    }
  }
  dot(47, "#fff0c1");
});
let half = new T.Group();
scene.add(half);
half.position.set(0.66, 0.426, 1.31);
half.rotation.x = 0.8;
mesh(
  new T.SphereGeometry(0.426, 80, 40, 0, tau, pi / 2, pi / 2),
  mat(0xff8000, { map: peel, bumpMap: rind, bumpScale: 0.032 }),
  V(),
  half,
);
mesh(
  new T.CircleGeometry(0.426, 96),
  mat(0xffffff, {
    map: citrus,
    bumpMap: citrus,
    bumpScale: 0.015,
    roughness: 0.56,
    envMapIntensity: 0.22,
  }),
  V(),
  half,
).rotation.x = -pi / 2;
ao(0.66, 1.31, 0.69, 0.65);
ao(0.66, 1.31, 0.43, 0.42);
import { makeDream } from "./dream.js";
const dream = makeDream({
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
});
const views = [
  [
    [0, 5.45, 14.05],
    [0, 2.68, 0],
  ],
  [
    [0.67, 2.63, 6.45],
    [-0.72, 1.39, 0],
  ],
  [
    [0.6, 5.7, 6.75],
    [-0.48, 4.62, 0],
  ],
  [
    [3.18, 3.15, 5.63],
    [1.53, 0.72, 0.44],
  ],
];
let tween,
  dirty = true,
  buttons = [...document.querySelectorAll("nav button")];
function go(p, t, instant = false) {
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
  tween = {
    p,
    t,
    a: camera.position.clone(),
    b: controls.target.clone(),
    time: performance.now() - (instant ? 1200 : 0),
  };
  dirty = true;
}
function view(n, instant = false) {
  document.querySelector("header").style.opacity = n === 0 ? 1 : 0;
  buttons.forEach((b, i) => b.classList.toggle("on", i === n));
  let [p, t] = (
    dream.active && n === 0
      ? [
          [0, 3.54, 14.4],
          [0, 2.77, 0],
        ]
      : views[n]
  ).map((v) => V(...v));
  go(
    p
      .sub(t)
      .multiplyScalar(Math.max(1, (n === 0 ? 0.97 : 0.77) / camera.aspect))
      .add(t),
    t,
    instant,
  );
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  view(
    Math.max(
      0,
      buttons.findIndex((b) => b.classList.contains("on")),
    ),
    true,
  );
}
resize();
window.onresize = resize;
buttons.forEach((b, i) => (b.onclick = () => view(i)));
document.querySelector("#help").onclick = () =>
  document.querySelector("dialog").showModal();
document.querySelector("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
document.querySelector("#reset").onclick = () => view(0);
window.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "h") document.body.classList.toggle("clean");
  if ("1234".includes(e.key)) view(+e.key - 1);
  if (e.key.toLowerCase() === "r") view(0);
});
controls.addEventListener("start", () => {
  tween = null;
  document.querySelector("header").style.opacity = 0;
});
controls.addEventListener("change", () => (dirty = true));
renderer.domElement.ondblclick = (e) => {
  let ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX / innerWidth) * 2 - 1,
      1 - (e.clientY / innerHeight) * 2,
    ),
    camera,
  );
  let hit = ray
    .intersectObjects(scene.children)
    .find(
      (h) =>
        h.object !== sky &&
        h.object.visible &&
        !h.object.userData.decor &&
        !h.object.material.transparent,
    );
  if (hit) go(camera.position.clone().lerp(hit.point, 0.56), hit.point);
};
function frame(now) {
  requestAnimationFrame(frame);
  if (tween) {
    let { a, b, p, t, time } = tween,
      k = Math.min(1, Math.max(0, (now - time) / 920)),
      v = k * k * (3 - 2 * k);
    let from = new T.Spherical().setFromVector3(a.clone().sub(b)),
      to = new T.Spherical().setFromVector3(p.clone().sub(t));
    if (Math.abs(to.theta - from.theta) > pi)
      from.theta += Math.sign(to.theta - from.theta) * tau;
    controls.target.lerpVectors(b, t, v);
    camera.position
      .setFromSphericalCoords(
        T.MathUtils.lerp(from.radius, to.radius, v),
        T.MathUtils.lerp(from.phi, to.phi, v),
        T.MathUtils.lerp(from.theta, to.theta, v),
      )
      .add(controls.target);
    if (k === 1) tween = null;
  }
  controls.update();
  if (camera.position.y < 0.06) {
    camera.position.y = 0.06;
    camera.lookAt(controls.target);
  }
  if (dream.update(now)) dirty = true;
  if (dirty) {
    renderer.render(scene, camera);
    dirty = false;
  }
}
requestAnimationFrame(frame);
