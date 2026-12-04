import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const canvas = document.querySelector("#scene");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const TREE = {
  baseY: -1.5,
  height: 6.25,
  radius: 2.32,
  starY: 5.02,
};

const state = {
  startTime: prefersReducedMotion ? -20 : 0,
  elapsed: prefersReducedMotion ? 20 : 0,
  pointerX: 0,
  pointerY: 0,
  replayFlash: 0,
};

let renderer;
let scene;
let camera;
let composer;
let bloomPass;
let treeDust;
let treeGlints;
let garlandCore;
let garlandHalo;
let starGroup;
let starGlow;
let starRays;
let starLight;
let snowPoints;
let codeTexture;
let auroraMaterial;
let waterMaterial;
let titleRevealed = prefersReducedMotion;
const ornamentItems = [];
const snowflakeSprites = [];
const rippleRings = [];

const clock = new THREE.Clock();
const dummyColor = new THREE.Color();

function mulberry32(seed) {
  return function random() {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(20261225);

function randomBetween(min, max) {
  return min + random() * (max - min);
}

function smoothstep(min, max, value) {
  const x = THREE.MathUtils.clamp((value - min) / (max - min), 0, 1);
  return x * x * (3 - 2 * x);
}

function easeOutCubic(value) {
  return 1 - Math.pow(1 - value, 3);
}

function createGlowTexture() {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 128;
  textureCanvas.height = 128;
  const context = textureCanvas.getContext("2d");
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.12, "rgba(225,249,255,.95)");
  gradient.addColorStop(0.3, "rgba(151,222,255,.52)");
  gradient.addColorStop(0.6, "rgba(93,167,255,.12)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createStarRaysTexture() {
  const size = 512;
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = size;
  textureCanvas.height = size;
  const context = textureCanvas.getContext("2d");
  context.translate(size / 2, size / 2);
  context.globalCompositeOperation = "lighter";

  const core = context.createRadialGradient(0, 0, 0, 0, 0, size * 0.21);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.16, "rgba(202,245,255,.98)");
  core.addColorStop(0.42, "rgba(101,204,255,.22)");
  core.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = core;
  context.fillRect(-size / 2, -size / 2, size, size);

  for (let index = 0; index < 16; index += 1) {
    const longRay = index % 2 === 0;
    const length = longRay ? randomBetween(150, 245) : randomBetween(60, 130);
    const width = longRay ? randomBetween(1.0, 3.2) : randomBetween(0.5, 1.4);
    const angle = (index / 16) * Math.PI * 2 + randomBetween(-0.04, 0.04);
    context.save();
    context.rotate(angle);
    const ray = context.createLinearGradient(0, 0, length, 0);
    ray.addColorStop(0, "rgba(255,255,255,.9)");
    ray.addColorStop(0.16, "rgba(174,234,255,.72)");
    ray.addColorStop(0.7, "rgba(114,200,255,.11)");
    ray.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = ray;
    context.beginPath();
    context.moveTo(6, 0);
    context.lineTo(20, -width);
    context.lineTo(length, 0);
    context.lineTo(20, width);
    context.closePath();
    context.fill();
    context.restore();
  }

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSnowflakeTexture() {
  const size = 256;
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = size;
  textureCanvas.height = size;
  const context = textureCanvas.getContext("2d");
  context.translate(size / 2, size / 2);
  context.strokeStyle = "rgba(225,248,255,.95)";
  context.lineCap = "round";
  context.shadowColor = "rgba(160,225,255,.8)";
  context.shadowBlur = 7;

  for (let arm = 0; arm < 6; arm += 1) {
    context.save();
    context.rotate((arm / 6) * Math.PI * 2);
    context.lineWidth = 3.2;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -98);
    context.stroke();

    for (const distance of [42, 68]) {
      const branchLength = distance > 55 ? 19 : 26;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, -distance);
      context.lineTo(-branchLength * 0.58, -distance - branchLength * 0.72);
      context.moveTo(0, -distance);
      context.lineTo(branchLength * 0.58, -distance - branchLength * 0.72);
      context.stroke();
    }
    context.restore();
  }

  context.fillStyle = "rgba(245,253,255,.9)";
  context.beginPath();
  context.arc(0, 0, 5.5, 0, Math.PI * 2);
  context.fill();

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createCodeTexture() {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 1024;
  textureCanvas.height = 1024;
  const context = textureCanvas.getContext("2d");
  context.fillStyle = "rgba(0,0,0,0)";
  context.fillRect(0, 0, textureCanvas.width, textureCanvas.height);
  context.font = '20px "Cascadia Code", Consolas, monospace';
  context.fillStyle = "rgba(164, 207, 238, .18)";

  const source = [
    "def ember(speed, angle, age):",
    "    reach = 1 - exp(-1.6 * age)",
    "    x = speed * cos(angle) * reach",
    "    y = speed * sin(angle) * reach",
    "    return x, y + 0.14 * age ** 2",
    "",
    "def bloom(distance, radius):",
    "    falloff = distance / radius",
    "    return exp(-falloff ** 2)",
    "",
    "def starlight(angle, time):",
    "    pulse = 0.86 + 0.14 * cos(time)",
    "    rays = abs(cos(4 * angle))",
    "    return pulse * rays ** 12",
    "",
    "def garland(height, time):",
    "    turn = 10 * pi * height",
    "    phase = turn + time * 0.25",
    "    radius = 1 - height",
    "    return radius * cos(phase), height",
    "",
    "def snowflake(index, time, height):",
    "    drift = sin(index * 2.1 + time * 0.18)",
    "    fall = (index + time * 0.03) % 1",
    "    return drift, height * fall",
    "",
    "def shimmer(seed, time):",
    "    wave = 0.5 + 0.5 * sin(seed + time)",
    "    return 0.2 + 0.8 * wave ** 6",
  ];

  source.forEach((line, index) => {
    context.fillText(line, 58, 80 + index * 30);
  });

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function initRenderer() {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.setClearColor(0x010511, 1);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020714, 0.011);

  camera = new THREE.PerspectiveCamera(43, window.innerWidth / window.innerHeight, 0.1, 120);
  updateCamera(true);

  const target = new THREE.WebGLRenderTarget(
    Math.floor(window.innerWidth * renderer.getPixelRatio()),
    Math.floor(window.innerHeight * renderer.getPixelRatio()),
    {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
    },
  );

  composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));

  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.52,
    0.54,
    0.62,
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}

function updateCamera(immediate = false) {
  if (!camera) return;
  const portrait = window.innerWidth / window.innerHeight < 0.82;
  const baseZ = portrait ? 15.8 : 12.2;
  const baseY = portrait ? 2.95 : 2.9;
  const targetX = state.pointerX * (portrait ? 0.18 : 0.4);
  const targetY = baseY + state.pointerY * 0.1;

  if (immediate) {
    camera.position.set(targetX, targetY, baseZ);
  }
  camera.userData.baseZ = baseZ;
  camera.userData.baseY = baseY;
  camera.lookAt(0, portrait ? 1.32 : 1.45, 0);
}

function createSky() {
  const geometry = new THREE.PlaneGeometry(54, 28, 1, 1);
  auroraMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float value = 0.0;
        float amplitude = 0.55;
        for (int i = 0; i < 5; i++) {
          value += amplitude * noise(p);
          p = p * 2.02 + vec2(8.1, 3.7);
          amplitude *= 0.48;
        }
        return value;
      }

      void main() {
        vec2 uv = vUv;
        float time = uTime * 0.035;
        float warp = sin(uv.x * 6.5 + time * 1.8) * 0.12;
        warp += sin(uv.x * 13.0 - time * 1.2 + uv.y * 4.0) * 0.045;

        vec2 p = vec2(uv.x * 3.7 + warp, uv.y * 5.3 - time);
        float current = fbm(p);
        float detail = fbm(p * 2.1 + vec2(2.4, -time * 0.8));
        float curtain = smoothstep(0.38, 0.8, current + detail * 0.34);
        float folds = pow(0.5 + 0.5 * sin(uv.x * 22.0 + detail * 7.0), 2.0);
        float horizon = smoothstep(0.34, 0.62, uv.y) * smoothstep(1.0, 0.82, uv.y);
        float lowerBand = smoothstep(0.43, 0.66, uv.y) * smoothstep(0.93, 0.69, uv.y);
        float upperBand = smoothstep(0.68, 0.9, uv.y) * smoothstep(1.01, 0.82, uv.y);

        vec3 green = vec3(0.025, 0.78, 0.61);
        vec3 cyan = vec3(0.04, 0.55, 0.83);
        vec3 magenta = vec3(0.57, 0.12, 0.76);
        vec3 color = mix(green, cyan, clamp(detail * 1.2, 0.0, 1.0));
        color = mix(color, magenta, smoothstep(0.52, 0.9, current + detail * 0.2));

        float glow = curtain * horizon * (0.54 + folds * 0.7);
        glow += lowerBand * curtain * 0.25;
        glow += upperBand * smoothstep(0.44, 0.86, detail) * 0.42;
        float alpha = clamp(glow * 0.3, 0.0, 0.34);
        gl_FragColor = vec4(color * (0.14 + glow * 0.72), alpha);
      }
    `,
  });

  const sky = new THREE.Mesh(geometry, auroraMaterial);
  sky.position.set(0, 6.1, -22);
  scene.add(sky);

  const hazeGeometry = new THREE.PlaneGeometry(46, 26);
  const hazeMaterial = new THREE.MeshBasicMaterial({
    map: createGlowTexture(),
    color: 0x082149,
    transparent: true,
    opacity: 0.07,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haze = new THREE.Mesh(hazeGeometry, hazeMaterial);
  haze.position.set(0, 4.2, -23.4);
  scene.add(haze);
}

function createStars() {
  const count = 1150;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = randomBetween(-26, 26);
    positions[index * 3 + 1] = randomBetween(0.2, 17);
    positions[index * 3 + 2] = randomBetween(-20, -6);
    const warmth = random();
    dummyColor.setRGB(
      0.62 + warmth * 0.34,
      0.78 + warmth * 0.18,
      0.92 + random() * 0.08,
    );
    colors[index * 3] = dummyColor.r;
    colors[index * 3 + 1] = dummyColor.g;
    colors[index * 3 + 2] = dummyColor.b;
    sizes[index] = randomBetween(0.35, 1.8);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute float aSize;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;
      uniform float uTime;

      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float pulse = 0.72 + 0.28 * sin(uTime * 0.55 + position.x * 2.1 + position.y);
        vAlpha = pulse;
        gl_PointSize = aSize * uPixelRatio * (58.0 / max(5.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float distanceToCenter = length(gl_PointCoord - 0.5);
        if (distanceToCenter > 0.5) discard;
        float alpha = smoothstep(0.5, 0.02, distanceToCenter);
        gl_FragColor = vec4(vColor, alpha * vAlpha);
      }
    `,
  });
  material.vertexColors = true;

  const stars = new THREE.Points(geometry, material);
  scene.add(stars);
  return material;
}

function mountainLayer({ z, bottomY, baseY, amplitude, color, seed, step }) {
  const layerRandom = mulberry32(seed);
  const points = [];
  for (let x = -32; x <= 32; x += step) {
    const macro = Math.sin(x * 0.52 + seed) * amplitude * 0.32;
    const micro = (layerRandom() - 0.4) * amplitude;
    points.push(new THREE.Vector2(x, baseY + macro + micro));
  }

  const positions = [];
  const colors = [];
  const baseColor = new THREE.Color(color);
  const topColor = baseColor.clone().offsetHSL(0.01, 0.03, 0.035);

  for (let index = 0; index < points.length - 1; index += 1) {
    const left = points[index];
    const right = points[index + 1];
    positions.push(
      left.x, bottomY, z,
      left.x, left.y, z,
      right.x, right.y, z,
      left.x, bottomY, z,
      right.x, right.y, z,
      right.x, bottomY, z,
    );
    colors.push(
      baseColor.r, baseColor.g, baseColor.b,
      topColor.r, topColor.g, topColor.b,
      topColor.r, topColor.g, topColor.b,
      baseColor.r, baseColor.g, baseColor.b,
      topColor.r, topColor.g, topColor.b,
      baseColor.r, baseColor.g, baseColor.b,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    fog: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
  return mesh;
}

function createMountains() {
  mountainLayer({
    z: -25,
    bottomY: -5.8,
    baseY: -0.2,
    amplitude: 2.15,
    color: 0x0a1a32,
    seed: 14,
    step: 1.3,
  });
  mountainLayer({
    z: -19.5,
    bottomY: -5.1,
    baseY: -0.72,
    amplitude: 1.45,
    color: 0x0a1a30,
    seed: 39,
    step: 1.1,
  });
  mountainLayer({
    z: -15.5,
    bottomY: -4.4,
    baseY: -1.05,
    amplitude: 0.78,
    color: 0x071527,
    seed: 73,
    step: 0.9,
  });
}

function createWater() {
  const geometry = new THREE.PlaneGeometry(55, 30, 1, 1);
  waterMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      uniform float uTime;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vWorld.xz;
        float distanceFromTree = length(p / vec2(5.8, 4.6));
        float wave = noise(p * 0.38 + vec2(uTime * 0.018, -uTime * 0.012));
        float bands = 0.5 + 0.5 * sin(p.y * 2.8 + p.x * 0.42 + wave * 4.0);
        float reflection = smoothstep(0.34, 0.82, wave) * (0.24 + bands * 0.52);
        float centerGlow = smoothstep(2.8, 0.15, distanceFromTree) * 0.24;
        float ripple = 0.5 + 0.5 * sin(distanceFromTree * 32.0 - uTime * 1.35);
        ripple *= smoothstep(3.0, 0.3, distanceFromTree) * smoothstep(0.0, 0.42, distanceFromTree);

        vec3 deep = vec3(0.008, 0.025, 0.072);
        vec3 teal = vec3(0.02, 0.25, 0.31);
        vec3 violet = vec3(0.13, 0.045, 0.23);
        vec3 color = mix(deep, teal, reflection * 0.55);
        color = mix(color, violet, smoothstep(0.58, 0.96, wave) * 0.34);
        color += vec3(0.04, 0.26, 0.35) * centerGlow;
        color += vec3(0.11, 0.27, 0.32) * ripple * 0.22;

        float alpha = 0.92 * smoothstep(1.0, 0.2, vUv.y);
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });

  const water = new THREE.Mesh(geometry, waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -1.57, 4.8);
  scene.add(water);

  for (let index = 0; index < 5; index += 1) {
    const material = new THREE.MeshBasicMaterial({
      color: index % 2 === 0 ? 0x8eeeff : 0x6acccf,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 0.91, 160), material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, -1.545 + index * 0.001, 0.08);
    ring.userData.phase = index / 5;
    rippleRings.push(ring);
    scene.add(ring);
  }
}

function createTreeParticles({
  count,
  sizeMin,
  sizeMax,
  colorSet,
  shellBias,
  thresholdOffset,
  opacity,
}) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const thresholds = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    const heightFactor = Math.pow(random(), 0.87);
    const radius = TREE.radius * (1 - heightFactor);
    const angle = random() * Math.PI * 2;
    const shell = random() < shellBias
      ? randomBetween(0.86, 1.035)
      : Math.sqrt(random()) * 0.95;
    const yNoise = randomBetween(-0.05, 0.05);

    positions[index * 3] = Math.cos(angle) * radius * shell;
    positions[index * 3 + 1] = TREE.baseY + heightFactor * TREE.height + yNoise;
    positions[index * 3 + 2] = Math.sin(angle) * radius * shell;

    dummyColor.copy(colorSet[Math.floor(random() * colorSet.length)]);
    if (random() < 0.12) {
      dummyColor.offsetHSL(0, 0, randomBetween(0.08, 0.24));
    }
    colors[index * 3] = dummyColor.r;
    colors[index * 3 + 1] = dummyColor.g;
    colors[index * 3 + 2] = dummyColor.b;

    sizes[index] = randomBetween(sizeMin, sizeMax);
    seeds[index] = random();
    thresholds[index] = THREE.MathUtils.clamp(
      (1 - heightFactor) * 0.68 + randomBetween(0.02, 0.17) + thresholdOffset,
      0,
      0.92,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute("aThreshold", new THREE.BufferAttribute(thresholds, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: prefersReducedMotion ? 1 : 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      attribute float aThreshold;
      uniform float uTime;
      uniform float uProgress;
      uniform float uPixelRatio;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float drift = sin(uTime * (0.24 + aSeed * 0.42) + aSeed * 29.0);
        p.x += drift * 0.012;
        p.z += cos(uTime * 0.27 + aSeed * 19.0) * 0.012;
        p.y += sin(uTime * 0.18 + aSeed * 37.0) * 0.025;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float reveal = smoothstep(aThreshold, aThreshold + 0.1, uProgress);
        float twinkle = 0.58 + 0.42 * sin(uTime * (0.85 + aSeed * 1.9) + aSeed * 51.0);
        float topFade = mix(1.0, 0.26, smoothstep(2.75, 4.86, p.y));
        vAlpha = reveal * (0.38 + twinkle * 0.62) * uOpacity * topFade;
        vColor = aColor;
        gl_PointSize = aSize * uPixelRatio * (120.0 / max(4.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 centered = gl_PointCoord - vec2(0.5);
        float distanceToCenter = length(centered);
        if (distanceToCenter > 0.5) discard;
        float glow = smoothstep(0.5, 0.0, distanceToCenter);
        float core = smoothstep(0.24, 0.0, distanceToCenter);
        float alpha = glow * glow * 0.46 + core * 0.54;
        gl_FragColor = vec4(vColor, alpha * vAlpha);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);
  return points;
}

function createGarland() {
  const points = [];
  const segmentCount = 880;
  const turns = 6.35;
  for (let index = 0; index <= segmentCount; index += 1) {
    const progress = index / segmentCount;
    const y = TREE.baseY + TREE.height * (1 - progress);
    const radius = TREE.radius * Math.pow(progress, 0.92);
    const angle = progress * Math.PI * 2 * turns;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.2);
  const geometry = new THREE.TubeGeometry(curve, segmentCount, 0.014, 5, false);
  const haloGeometry = new THREE.TubeGeometry(curve, segmentCount, 0.063, 5, false);

  const coreMaterial = new THREE.MeshBasicMaterial({
    color: 0xcaf7ff,
    transparent: true,
    opacity: 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: 0x58bfff,
    transparent: true,
    opacity: 0.055,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  garlandCore = new THREE.Mesh(geometry, coreMaterial);
  garlandHalo = new THREE.Mesh(haloGeometry, haloMaterial);
  garlandCore.userData.totalIndexCount = geometry.index.count;
  garlandHalo.userData.totalIndexCount = haloGeometry.index.count;
  garlandCore.geometry.setDrawRange(0, prefersReducedMotion ? geometry.index.count : 0);
  garlandHalo.geometry.setDrawRange(0, prefersReducedMotion ? haloGeometry.index.count : 0);
  scene.add(garlandHalo, garlandCore);
}

function createStarGeometry() {
  const shape = new THREE.Shape();
  const points = 8;
  for (let index = 0; index < points * 2; index += 1) {
    const angle = (index / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const radius = index % 2 === 0 ? 0.34 : 0.145;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
}

function createStar() {
  starGroup = new THREE.Group();
  starGroup.position.set(0, prefersReducedMotion ? TREE.starY : 0.5, 0);

  const geometry = createStarGeometry();
  geometry.center();
  const material = new THREE.MeshStandardMaterial({
    color: 0xe9fbff,
    emissive: 0x95ddff,
    emissiveIntensity: 1.28,
    metalness: 0.28,
    roughness: 0.18,
    flatShading: true,
  });
  const star = new THREE.Mesh(geometry, material);
  star.rotation.z = -Math.PI / 16;
  starGroup.add(star);

  const rayMaterial = new THREE.SpriteMaterial({
    map: createStarRaysTexture(),
    color: 0xd7f8ff,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  starRays = new THREE.Sprite(rayMaterial);
  starRays.scale.set(3.25, 3.25, 1);
  starGroup.add(starRays);

  const glowMaterial = new THREE.SpriteMaterial({
    map: createGlowTexture(),
    color: 0x7dd7ff,
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  starGlow = new THREE.Sprite(glowMaterial);
  starGlow.scale.set(1.65, 1.65, 1);
  starGroup.add(starGlow);

  starLight = new THREE.PointLight(0x9feaff, 3.5, 9, 1.9);
  starLight.position.set(0, -0.1, 0.55);
  starGroup.add(starLight);
  scene.add(starGroup);
}

function createOrnaments() {
  const goldMaterial = new THREE.MeshBasicMaterial({
    color: 0xffc86e,
    wireframe: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const goldSolid = new THREE.MeshBasicMaterial({
    color: 0xffd690,
    transparent: true,
    opacity: 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ornamentColors = [0xff304f, 0xffb52f, 0x39d76f, 0x56cfff, 0xff6f65];

  function placeItem(item, heightFactor, angle) {
    const radius = TREE.radius * (1 - heightFactor) * 1.015;
    item.position.set(
      Math.cos(angle) * radius,
      TREE.baseY + heightFactor * TREE.height,
      Math.sin(angle) * radius,
    );
    item.rotation.y = -angle + Math.PI / 2;
    item.scale.setScalar(prefersReducedMotion ? 1 : 0.001);
    item.userData.threshold =
      THREE.MathUtils.clamp((1 - heightFactor) * 0.68 + randomBetween(0.14, 0.26), 0, 0.94);
    ornamentItems.push(item);
    scene.add(item);
  }

  for (let index = 0; index < 21; index += 1) {
    const radius = randomBetween(0.052, 0.09);
    const color = ornamentColors[index % ornamentColors.length];
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 9), material);
    placeItem(sphere, randomBetween(0.12, 0.84), random() * Math.PI * 2);
  }

  for (let index = 0; index < 14; index += 1) {
    const bell = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.23, 8, 1, true), goldMaterial);
    body.position.y = -0.07;
    bell.add(body);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 4, 14), goldSolid);
    handle.position.y = 0.085;
    handle.rotation.x = Math.PI / 2;
    bell.add(handle);

    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), goldSolid);
    clapper.position.y = -0.205;
    bell.add(clapper);
    placeItem(bell, randomBetween(0.2, 0.8), random() * Math.PI * 2);
  }
}

function createSnow() {
  const count = 520;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = randomBetween(-11, 11);
    positions[index * 3 + 1] = randomBetween(-1.8, 9.2);
    positions[index * 3 + 2] = randomBetween(-2, 7);
    sizes[index] = randomBetween(0.7, 3.7);
    speeds[index] = randomBetween(0.13, 0.36);
    phases[index] = random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
      uMap: { value: createGlowTexture() },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aSpeed;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float fall = mod(p.y + 2.0 - uTime * aSpeed, 12.0) - 2.0;
        p.y = fall;
        p.x += sin(uTime * 0.33 + aPhase + p.y * 0.45) * 0.38;
        p.z += cos(uTime * 0.24 + aPhase) * 0.16;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vAlpha = smoothstep(-2.0, 0.0, p.y) * smoothstep(9.5, 7.2, p.y);
        gl_PointSize = aSize * uPixelRatio * (64.0 / max(3.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;

      void main() {
        vec4 sprite = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(vec3(0.82, 0.94, 1.0), sprite.a * vAlpha * 0.52);
      }
    `,
  });
  snowPoints = new THREE.Points(geometry, material);
  scene.add(snowPoints);

  const flakeTexture = createSnowflakeTexture();
  for (let index = 0; index < 22; index += 1) {
    const material = new THREE.SpriteMaterial({
      map: flakeTexture,
      color: 0xdff8ff,
      transparent: true,
      opacity: randomBetween(0.18, 0.46),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      rotation: random() * Math.PI,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(
      randomBetween(-9.5, 9.5),
      randomBetween(-1.4, 8.4),
      randomBetween(0.2, 5.8),
    );
    const scale = randomBetween(0.12, 0.42);
    sprite.scale.set(scale, scale, 1);
    sprite.userData.speed = randomBetween(0.1, 0.25);
    sprite.userData.sway = random() * Math.PI * 2;
    sprite.userData.rotationSpeed = randomBetween(-0.2, 0.2);
    snowflakeSprites.push(sprite);
    scene.add(sprite);
  }
}

function createTree() {
  const dustyColors = [
    new THREE.Color(0xe9fbff),
    new THREE.Color(0xb9eaff),
    new THREE.Color(0x77c9ff),
    new THREE.Color(0xf7fbff),
    new THREE.Color(0x82e9dc),
  ];
  const glintColors = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbdefff),
    new THREE.Color(0xffefbf),
    new THREE.Color(0xffb6ad),
    new THREE.Color(0xa1ffdf),
  ];

  treeDust = createTreeParticles({
    count: 18500,
    sizeMin: 0.18,
    sizeMax: 0.72,
    colorSet: dustyColors,
    shellBias: 0.72,
    thresholdOffset: 0,
    opacity: 0.17,
  });
  treeGlints = createTreeParticles({
    count: 1700,
    sizeMin: 0.55,
    sizeMax: 1.62,
    colorSet: glintColors,
    shellBias: 0.9,
    thresholdOffset: 0.04,
    opacity: 0.48,
  });

  createGarland();
  createOrnaments();
}

function addCodeTexture() {
  codeTexture = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 8.5),
    new THREE.MeshBasicMaterial({
      map: createCodeTexture(),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  codeTexture.position.set(-7.3, 2.35, -2.8);
  codeTexture.rotation.y = 0.12;
  scene.add(codeTexture);
}

function revealTitle() {
  if (titleRevealed) return;
  titleRevealed = true;
  document.body.classList.add("is-revealed");
}

function restart() {
  state.startTime = state.elapsed;
  state.replayFlash = 1;
  titleRevealed = false;
  document.body.classList.remove("is-revealed");
  if (!prefersReducedMotion) {
    treeDust.material.uniforms.uProgress.value = 0;
    treeGlints.material.uniforms.uProgress.value = 0;
    garlandCore.geometry.setDrawRange(0, 0);
    garlandHalo.geometry.setDrawRange(0, 0);
    starGroup.position.y = 0.5;
  }
}

function updateScene(time) {
  const storyTime = prefersReducedMotion ? 20 : Math.max(0, time - state.startTime);
  const treeProgress = prefersReducedMotion
    ? 1
    : smoothstep(3.15, 8.95, storyTime);

  if (auroraMaterial) auroraMaterial.uniforms.uTime.value = time;
  if (waterMaterial) waterMaterial.uniforms.uTime.value = time;
  if (snowPoints) snowPoints.material.uniforms.uTime.value = time;
  if (treeDust) treeDust.material.uniforms.uTime.value = time;
  if (treeGlints) treeGlints.material.uniforms.uTime.value = time;

  if (treeDust) treeDust.material.uniforms.uProgress.value = treeProgress;
  if (treeGlints) treeGlints.material.uniforms.uProgress.value = treeProgress;

  if (garlandCore && !prefersReducedMotion) {
    const coreCount = Math.floor(
      garlandCore.userData.totalIndexCount * treeProgress,
    );
    const haloCount = Math.floor(
      garlandHalo.userData.totalIndexCount * treeProgress,
    );
    garlandCore.geometry.setDrawRange(0, coreCount);
    garlandHalo.geometry.setDrawRange(0, haloCount);
  }

  const rise = prefersReducedMotion ? 1 : smoothstep(1.25, 3.05, storyTime);
  if (starGroup) {
    starGroup.position.y = prefersReducedMotion
      ? TREE.starY
      : THREE.MathUtils.lerp(0.5, TREE.starY, easeOutCubic(rise));
    const appear = prefersReducedMotion ? 1 : smoothstep(0.05, 1.1, storyTime);
    const settle = prefersReducedMotion ? 1 : 0.86 + Math.sin(time * 1.9) * 0.055;
    starGroup.scale.setScalar(appear * settle);
    starGroup.rotation.z = Math.sin(time * 0.23) * 0.08;
    if (starGlow) starGlow.material.opacity = 0.38 + Math.sin(time * 2.1) * 0.1;
    if (starRays) {
      starRays.material.opacity = 0.38 + Math.sin(time * 1.7) * 0.06;
      starRays.material.rotation = time * 0.025;
    }
    if (starLight) starLight.intensity = 3.2 + Math.sin(time * 1.85) * 1.1;
  }

  ornamentItems.forEach((item) => {
    const visibility = prefersReducedMotion
      ? 1
      : smoothstep(
          item.userData.threshold,
          item.userData.threshold + 0.12,
          treeProgress,
        );
    item.scale.setScalar(Math.max(0.001, visibility));
    item.rotation.z = Math.sin(time * 0.35 + item.position.y * 2.0) * 0.05;
  });

  snowflakeSprites.forEach((sprite, index) => {
    sprite.position.y -= sprite.userData.speed * 0.016;
    if (sprite.position.y < -1.55) sprite.position.y = 8.6;
    sprite.position.x += Math.sin(time * 0.25 + sprite.userData.sway + index) * 0.0014;
    sprite.material.rotation += sprite.userData.rotationSpeed * 0.016;
  });

  rippleRings.forEach((ring, index) => {
    const phase = (time * 0.12 + ring.userData.phase) % 1;
    const radius = 1.65 + phase * 2.9;
    ring.scale.setScalar(radius);
    ring.material.opacity = Math.sin(phase * Math.PI) * (0.12 - index * 0.008);
  });

  if (codeTexture) {
    const codeVisibility = 1 - smoothstep(14.5, 19.5, storyTime);
    codeTexture.material.opacity = 0.5 * Math.max(0.11, codeVisibility);
  }

  if (storyTime >= 9.1) revealTitle();
}

function updateCameraMotion(time) {
  const portrait = window.innerWidth / window.innerHeight < 0.82;
  const baseZ = camera.userData.baseZ ?? (portrait ? 15.8 : 12.2);
  const baseY = camera.userData.baseY ?? (portrait ? 2.95 : 2.9);
  const pointerScale = portrait ? 0.18 : 0.4;
  const targetX = state.pointerX * pointerScale + Math.sin(time * 0.12) * 0.055;
  const targetY = baseY + state.pointerY * 0.1 + Math.sin(time * 0.18) * 0.035;
  camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, 0.025);
  camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, 0.025);
  camera.rotation.z = Math.sin(time * 0.08) * 0.002;
  camera.lookAt(0, portrait ? 1.32 : 1.45, 0);
}

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  state.elapsed += delta;
  state.replayFlash *= 0.92;
  updateScene(state.elapsed);
  updateCameraMotion(state.elapsed);
  bloomPass.strength = 0.5 + Math.sin(state.elapsed * 0.45) * 0.025;
  composer.render();
  requestAnimationFrame(animate);
}

function handleResize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(width, height);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(width, height);
  bloomPass.resolution.set(width, height);
  updateCamera(true);
}

function handlePointerMove(event) {
  state.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
  state.pointerY = -((event.clientY / window.innerHeight) * 2 - 1);
}

function init() {
  initRenderer();
  createSky();
  createStars();
  createMountains();
  createWater();
  createTree();
  createStar();
  createSnow();
  addCodeTexture();

  if (prefersReducedMotion) {
    revealTitle();
  }

  window.addEventListener("resize", handleResize);
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  window.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "r") restart();
  });
  canvas.addEventListener("dblclick", restart);

  clock.start();
  animate();
}

try {
  init();
} catch (error) {
  console.error(error);
  document.body.innerHTML = `
    <main style="min-height:100%;display:grid;place-items:center;padding:2rem;text-align:center;background:#020713;color:#effcff;font-family:Georgia,serif">
      <div>
        <h1 style="font-weight:400;font-size:2rem">Merry Christmas</h1>
        <p style="color:#a9c3d9">此浏览器无法启动 WebGL 场景。</p>
      </div>
    </main>
  `;
}
