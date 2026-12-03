// Rascacielos de cristal y las figuras cromadas, sobre el cielo de CSS.
// Se mueven con los graves de la canción (window.music, en app.js).
import * as THREE from "/vendor/three.module.js?v=29";

const canvas = document.querySelector(".gl");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isDark = () => document.documentElement.dataset.theme === "dark";

// colores en sRGB tal cual: el shader de los edificios no convierte el espacio de color
const rgb = hex => new THREE.Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);

const LENGTH = 120; // largo del tramo de calle que se repite
const COLUMN = 460; // media columna de texto: ahí los edificios casi no se ven

function random(seed) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function streetGeometry(rand) {
  const position = [], normal = [], uv = [], tints = [];
  const quad = (a, b, c, d, n, w, h, tint) => {
    for (const [p, u, v] of [[a, 0, 0], [b, w, 0], [c, w, h], [a, 0, 0], [c, w, h], [d, 0, h]]) {
      position.push(...p); normal.push(...n); uv.push(u, v); tints.push(tint);
    }
  };
  // solo las dos caras que se ven desde la calle; uv en número de ventanas
  const tower = (x0, x1, near, far, y0, y1, tint) => {
    const h = Math.round((y1 - y0) / 2);
    quad([x0, y0, near], [x1, y0, near], [x1, y1, near], [x0, y1, near], [0, 0, 1], Math.round(Math.abs(x1 - x0) / 1.8), h, tint);
    quad([x0, y0, far], [x0, y0, near], [x0, y1, near], [x0, y1, far], [x0 > 0 ? -1 : 1, 0, 0], Math.round((near - far) / 1.8), h, tint);
  };
  for (const side of [-1, 1]) {
    for (let z = 0; z < LENGTH - 8;) {
      const depth = Math.min(9 + rand() * 7, LENGTH - z);
      const x = side * (14 + rand() * 3), h = 1 + rand() * 25, tint = rand();
      tower(x, x + side * 11, -z, -z - depth, -60, h, tint);
      if (rand() < .4) tower(x + side * 2, x + side * 9, -z - 1.5, -z - depth + 1.5, h, h + 5 + rand() * 9, tint);
      z += depth + 3 + rand() * 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("tint", new THREE.Float32BufferAttribute(tints, 1));
  return geo;
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.autoClear = false;

  // --- edificios ---
  const U = {
    uTop: { value: null }, uLow: { value: null }, uNight: { value: 0 }, uBeat: { value: 0 },
    uWidth: { value: 1 }, uColumn: { value: 0 },
  };
  const street = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: U,
    vertexShader: `
      attribute float tint;
      varying vec2 vUv; varying vec3 vN, vV; varying float vDepth; flat varying float vTint;
      void main() {
        vUv = uv; vTint = tint; vN = normal;
        vec4 w = modelMatrix * vec4(position, 1.);
        vV = w.xyz - cameraPosition;
        vec4 mv = viewMatrix * w;
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uTop, uLow;
      uniform float uNight, uBeat, uWidth, uColumn;
      varying vec2 vUv; varying vec3 vN, vV; varying float vDepth; flat varying float vTint;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 f = abs(fract(vUv) - .5), w = max(fwidth(vUv), vec2(.002));
        vec2 e = 1. - smoothstep(vec2(.43) - w, vec2(.43) + w, f);
        float blur = clamp(max(w.x, w.y) * 2. - .3, 0., 1.);
        float glassy = mix(e.x * e.y, .74, blur);
        float id = hash(floor(vUv) + vTint * 91.);

        // el cristal refleja el cielo, un poco distinto en cada ventana
        vec3 v = normalize(vV), r = reflect(v, vN);
        float up = r.y * .9 + .35 + (id - .5) * .14 * (1. - blur);
        vec3 glass = mix(uLow, uTop, smoothstep(-.15, .75, up));
        float shine = pow(1. - abs(dot(v, vN)), 3.);
        glass = mix(glass, vec3(1.), shine * .3);
        vec3 frame = mix(vec3(.86, .92, .96), vec3(.74, .84, .91), vTint);
        vec3 day = mix(frame, glass, glassy) * (abs(vN.x) > .5 ? 1. : .9);

        float lit = step(.8, fract(id * 7.3)) * mix(e.x * e.y, .5, blur);
        vec3 night = mix(vec3(.05, .1, .17), glass * .55, glassy * .8) + lit * vec3(.75, .6, .4) * (.4 + uBeat * .4);

        float side = abs(gl_FragCoord.x / uWidth - .5);
        float a = mix(.13, .88, smoothstep(uColumn - .06, uColumn + .08, side)) * (1. - smoothstep(25., 130., vDepth));
        gl_FragColor = vec4(mix(day, night, uNight) * a, a);
      }`,
  });

  const city = new THREE.Scene();
  const geo = streetGeometry(random(1994));
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(geo, street);
    m.position.z = -i * LENGTH;
    m.frustumCulled = false;
    city.add(m);
  }
  const camera = new THREE.PerspectiveCamera(62, 1, .1, 300);
  camera.rotation.order = "YXZ";

  // --- figuras cromadas, con su propia cámara para que no se deformen ---
  const front = new THREE.Scene();
  const lens = new THREE.PerspectiveCamera(30, 1, .1, 60);
  const H = 6, D = H / Math.tan(Math.PI / 12);

  // el metal puro solo muestra reflejos: sin un entorno prefiltrado (PMREM) sale negro
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  function makeEnv() {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d"), grad = g.createLinearGradient(0, 0, 0, 256);
    const stops = isDark()
      ? [[0, "#13335a"], [.4, "#1d4e74"], [.49, "#bfe6ff"], [.53, "#16374f"], [1, "#05101d"]]
      : [[0, "#cfe9ff"], [.3, "#5ea3df"], [.46, "#ffffff"], [.52, "#1f4f6f"], [.72, "#123247"], [1, "#0a2030"]];
    stops.forEach(s => grad.addColorStop(...s));
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const env = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    return env;
  }
  front.add(new THREE.AmbientLight(0xffffff, .5));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(3, 5, 4);
  front.add(key);

  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xeaf1f6, metalness: 1, roughness: .03,
    iridescence: .4, iridescenceIOR: 1.3, envMapIntensity: 1.6,
    clearcoat: .25, clearcoatRoughness: .18,
  });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(1.15, .42, 64, 140), chrome);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.05, 80, 80), chrome);
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(.52, .2, 160, 24), chrome);
  const figures = new THREE.Group();
  figures.position.z = -D;
  figures.add(torus, sphere, knot);
  front.add(figures);

  let z = 0, speed = 2, beat = 0, time = 0, px = 0, py = 0;

  function draw() {
    U.uBeat.value = beat;
    camera.position.set(0, 3, -z);
    camera.rotation.y += (-px * .1 - camera.rotation.y) * .05;
    camera.rotation.x += (.06 - py * .06 - camera.rotation.x) * .05;

    const W = H * camera.aspect, narrow = canvas.clientWidth < 1280;
    const s = (narrow ? .6 : 1.25) * (1 + beat * .04), x = narrow ? W * (camera.aspect < .9 ? .74 : .95) : Math.min(W * .84, 8.6);
    const bob = (f, p) => Math.sin(time * .7 * f + p) * .25;
    torus.position.set(x, H * (narrow ? .58 : .5) + bob(1, 0), 0);
    sphere.position.set(narrow ? W : -x, -H * .22 + bob(1.1, 1), 0);
    knot.position.set(narrow ? -W : x * .95, -H * .62 + bob(.9, 2), 0);
    torus.scale.setScalar(s); sphere.scale.setScalar(s * .85); knot.scale.setScalar(s);
    torus.rotation.set(.5 + time * .44, time * .52, 0);
    knot.rotation.set(time * .56, time * .44, 0);
    figures.rotation.y += (px * .12 - figures.rotation.y) * .06;
    figures.rotation.x += (py * .1 - figures.rotation.x) * .06;

    renderer.clear();
    renderer.render(city, camera);
    renderer.clearDepth();
    renderer.render(front, lens);
  }

  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    U.uWidth.value = canvas.width;
    U.uColumn.value = Math.min(COLUMN / w, .4);
    camera.aspect = lens.aspect = w / h;
    camera.updateProjectionMatrix();
    lens.updateProjectionMatrix();
    draw();
  }

  function theme() {
    const dark = isDark();
    U.uTop.value = rgb(dark ? 0x14385c : 0x4f9edb);
    U.uLow.value = rgb(dark ? 0x3a7496 : 0xdff1fb);
    U.uNight.value = dark ? 1 : 0;
    const old = front.environment;
    front.environment = makeEnv();
    if (old) old.dispose();
    if (still) draw();
  }

  theme();
  resize();
  canvas.classList.add("ready");
  addEventListener("resize", resize, { passive: true });
  new MutationObserver(theme).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  if (still) return;

  if (matchMedia("(pointer: fine)").matches) {
    addEventListener("pointermove", e => {
      px = e.clientX / innerWidth - .5;
      py = e.clientY / innerHeight - .5;
    }, { passive: true });
  }

  let last = 0;
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    const music = window.music;
    beat += ((music ? music.bass() : 0) - beat) * .25;
    speed += ((music && music.playing ? 5 + beat * 7 : 2) - speed) * .04;
    time += dt;
    z = (z + speed * dt) % LENGTH;
    draw();
  });
}

// después del primer pintado, para que el texto no espere a los shaders
if (canvas) requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (err) {
    // sin WebGL queda solo el cielo
  }
}));
