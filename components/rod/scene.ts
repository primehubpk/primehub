import type { RodShape } from '@/lib/rod';

/**
 * Draws the rod and the bangles in plain WebGL 2 (no 3D library). One unit is one CSS pixel at
 * the depth of the rod, so the page can place its own words and tags exactly.
 */
export type Pose = {
  /** Which bangle, or -1 for a photo: the page shows the photo itself, only its cords are drawn here. */
  index: number;
  /** Width of a photo on the rod. */
  wide?: number;
  x: number;
  z: number;
  /** Turn about the upright line, in radians. */
  yaw: number;
  swing: number;
  /** Diameter of the ring in px. */
  size: number;
  /** 0 is solid, 1 has faded into the page. */
  ghost: number;
  /** 1 is there, 0 is gone: for a bangle that is leaving the stage. */
  fade: number;
};
export type Frame = { width: number; height: number; rodY: number; rodGhost: number; poses: Pose[]; lens?: { scale: number; x: number; y: number } };
export type Scene = { draw: (frame: Frame) => void; resize: () => void; destroy: () => void };

export const CORD = 30;
const TILT = 0.34;
/** How far the eye is from the rod. */
const FAR = 1500;
const AROUND = 64;
const ALONG = 96;
const PAPER = [1, 0.976, 0.965] as const;

const VERTEX = `#version 300 es
precision highp float; precision highp int;
in vec2 g;
uniform mat4 view, model;
uniform int part;            // 0 outside, 1 inside, 2 end rings, 3 tube, 4 flat picture, 5 shadow
uniform bool roll;
uniform float radius, len, rings, tiles, from;
uniform vec3 p0, p1;
uniform float tube;
uniform vec2 span;           // where this bangle starts and ends along the stack
uniform vec4 box;            // centre x, centre y, width, height
out vec2 uv; out vec3 n; out vec3 world;
const float TAU = 6.2831853;
void main() {
  vec3 p; n = vec3(0., 0., 1.); uv = g;
  if (part <= 2) {
    float a = (g.x - .5) * TAU, r = radius, v = g.y;
    float wave = rings > 0. ? pow(abs(sin(3.14159 * rings * v)), .55) - 1. : 0.;
    if (part == 0) r *= 1. + wave * .045;
    if (part == 1) r *= .9;
    if (part == 2) { r *= mix(.9, rings > 0. ? .96 : 1., fract(g.y * 1.9999)); v = g.y < .5 ? 0. : 1.; }
    float s = sin(a), c = cos(a);
    float w = mix(span.x, span.y, part == 2 ? mix(.02, .98, v) : v);
    v = mix(span.x, span.y, v);
    if (roll) { p = vec3(s * r, len * (.5 - v), c * r); n = vec3(s, 0., c); if (part == 2) n = vec3(0., g.y < .5 ? 1. : -1., 0.); }
    else { p = vec3(len * (v - .5), -s * r, c * r); n = vec3(0., -s, c); if (part == 2) n = vec3(g.y < .5 ? -1. : 1., 0., 0.); }
    if (part == 1) n = -n;
    uv = vec2((a - from) / (TAU / tiles), w);
  } else if (part == 3) {
    vec3 d = normalize(p1 - p0), e = normalize(cross(d, vec3(.13, .21, 1.))), f = cross(d, e);
    float a = g.x * TAU; n = e * cos(a) + f * sin(a);
    p = mix(p0, p1, g.y) + n * tube;
  } else {
    p = vec3(box.x + (g.x - .5) * box.z, box.y - (g.y - .5) * box.w, p0.z);
  }
  vec4 w = model * vec4(p, 1.);
  n = mat3(model) * n; world = w.xyz;
  gl_Position = view * w;
}`;

const FRAGMENT = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; in vec3 n; in vec3 world;
uniform int part;
uniform float rings;
uniform sampler2D art;
uniform vec3 tint, paper, eye;
uniform float ghost, fade;
out vec4 outColor;
void main() {
  if (part == 5) {
    vec2 q = (uv - .5) * 2.;
    float a = pow(max(0., 1. - dot(q, q)), 2.) * .17 * (1. - ghost) * fade;
    outColor = vec4(vec3(.36, .2, .16) * a, a); return;
  }
  vec3 N = normalize(n), V = normalize(eye - world);
  vec3 H1 = normalize(V + normalize(vec3(-.45, .75, .8))), H2 = normalize(V + normalize(vec3(.8, .2, .7)));
  float face = max(dot(N, V), 0.), up = N.y * .5 + .5;
  vec3 c; float a = 1.;
  if (part == 3) {
    c = tint * (.5 + .5 * up) + vec3(1., .97, .93) * (pow(max(dot(N, H1), 0.), 38.) * .75 + pow(max(dot(N, H2), 0.), 24.) * .25);
  } else {
    vec4 t = texture(art, uv); a = t.a;
    if (part == 4) c = t.rgb;
    else if (part == 1) {
      float band = pow(max(dot(N, H1), 0.), 9.) * .5 + pow(max(dot(N, H2), 0.), 16.) * .35;
      float groove = rings > 1. ? .8 + .2 * pow(abs(sin(3.14159 * rings * uv.y)), .5) : 1.;
      c = (tint * (.64 + .3 * face + .14 * up) + tint * band * .35 + vec3(1., .95, .86) * band * .32) * groove;
    } else if (part == 2) c = mix(t.rgb, tint, .6) * (.74 + .4 * face) + vec3(1., .96, .9) * pow(max(dot(N, H1), 0.), 20.) * .25;
    else {
      // Straight on, the colour is the photo's own. Only the turn of the ring and the lamps are added.
      float light = dot(t.rgb, vec3(.3, .59, .11));
      float glint = pow(max(dot(N, H1), 0.), 26.) * (.1 + .5 * light * light) + pow(max(dot(N, H2), 0.), 20.) * (.05 + .3 * light * light);
      c = t.rgb * mix(.52, 1.05, smoothstep(0., .62, face)) * (.95 + .1 * up) + vec3(1., .96, .9) * glint * .7;
    }
  }
  if (a < .12) discard;
  c = mix(c, paper, ghost);
  outColor = vec4(c * a, a) * fade;
}`;

type Mat = Float32Array;
const mul = (a: Mat, b: Mat) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) for (let k = 0; k < 4; k += 1) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const move = (x: number, y: number, z: number) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const turnX = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const turnY = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
const turnZ = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };

/** Height a bangle takes under the rod, tassel included. */
export function drop(shape: RodShape, size: number) {
  const body = shape.hang === 'roll' ? size * shape.ratio + 16 : size;
  const tail = shape.tail ? (size * shape.ratio * shape.tail.width) / shape.tail.ratio - size * 0.03 : 0;
  return CORD + body + tail;
}

export function createScene(canvas: HTMLCanvasElement, shapes: RodShape[], wanted: number[], onLoad: (index: number) => void): Scene | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null; }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(program)); return null; }
  gl.useProgram(program);

  const points = new Float32Array((AROUND + 1) * (ALONG + 1) * 2);
  const order = new Uint16Array(AROUND * ALONG * 6);
  for (let j = 0, p = 0; j <= ALONG; j += 1) for (let i = 0; i <= AROUND; i += 1) { points[p++] = i / AROUND; points[p++] = j / ALONG; }
  for (let j = 0, q = 0; j < ALONG; j += 1) for (let i = 0; i < AROUND; i += 1) {
    const a = j * (AROUND + 1) + i, b = a + AROUND + 1;
    order.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6;
  }
  // A second, coarse grid for tubes, pictures and straight rolls.
  const fewPoints = new Float32Array(13 * 2 * 2), fewOrder = new Uint16Array(12 * 6);
  for (let j = 0, p = 0; j < 2; j += 1) for (let i = 0; i <= 12; i += 1) { fewPoints[p++] = i / 12; fewPoints[p++] = j; }
  for (let i = 0; i < 12; i += 1) fewOrder.set([i, i + 13, i + 1, i + 1, i + 13, i + 14], i * 6);
  const plainPoints = new Float32Array((AROUND + 1) * 2 * 2), plainOrder = new Uint16Array(AROUND * 6);
  for (let j = 0, p = 0; j < 2; j += 1) for (let i = 0; i <= AROUND; i += 1) { plainPoints[p++] = i / AROUND; plainPoints[p++] = j; }
  for (let i = 0; i < AROUND; i += 1) plainOrder.set([i, i + AROUND + 1, i + 1, i + 1, i + AROUND + 1, i + AROUND + 2], i * 6);
  const capPoints = new Float32Array((AROUND + 1) * 4 * 2), capOrder = new Uint16Array(AROUND * 12);
  [0, 0.4999, 0.5, 0.99995].forEach((y, j) => { for (let i = 0; i <= AROUND; i += 1) capPoints.set([i / AROUND, y], (j * (AROUND + 1) + i) * 2); });
  for (let k = 0; k < 2; k += 1) for (let i = 0; i < AROUND; i += 1) {
    const a = k * 2 * (AROUND + 1) + i, b = a + AROUND + 1;
    capOrder.set([a, b, a + 1, a + 1, b, b + 1], (k * AROUND + i) * 6);
  }

  const mesh = (vertices: Float32Array, indices: Uint16Array) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'g');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    return { vao, count: indices.length };
  };
  const fine = mesh(points, order), few = mesh(fewPoints, fewOrder), plain = mesh(plainPoints, plainOrder), caps = mesh(capPoints, capOrder);

  const names = ['view', 'model', 'part', 'roll', 'radius', 'len', 'rings', 'tiles', 'from', 'p0', 'p1', 'tube', 'box', 'span', 'tint', 'paper', 'eye', 'ghost', 'fade', 'art'] as const;
  const at = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<(typeof names)[number], WebGLUniformLocation | null>;

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  let alive = true;
  const load = (src: string, done: (texture: WebGLTexture) => void) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (!alive) return;
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      done(texture);
    };
    image.src = src;
  };
  const art: Array<WebGLTexture | undefined> = [], tails: Array<WebGLTexture | undefined> = [];
  for (const index of new Set(wanted)) {
    const shape = shapes[index];
    if (!shape) continue;
    const ready = () => { if (art[index] && (!shape.tail || tails[index])) onLoad(index); };
    load(`/rod/${shape.art}.webp`, (texture) => { art[index] = texture; ready(); });
    if (shape.tail) load(`/rod/${shape.art}-tail.webp`, (texture) => { tails[index] = texture; ready(); });
  }

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform3fv(at.paper, PAPER);

  const show = (shape: { vao: WebGLVertexArrayObject; count: number }, part: number) => {
    gl.uniform1i(at.part, part);
    gl.bindVertexArray(shape.vao);
    gl.drawElements(gl.TRIANGLES, shape.count, gl.UNSIGNED_SHORT, 0);
  };
  const line = (a: readonly number[], b: readonly number[], thick: number) => {
    gl.uniform3f(at.p0, a[0], a[1], a[2]);
    gl.uniform3f(at.p1, b[0], b[1], b[2]);
    gl.uniform1f(at.tube, thick);
    show(few, 3);
  };

  const hang = (pose: Pose, rodY: number) => {
    if (pose.index < 0) {
      const half = (pose.wide ?? 0) * 0.32;
      gl.uniform1f(at.ghost, pose.ghost);
      gl.uniform1f(at.fade, pose.fade);
      gl.uniformMatrix4fv(at.model, false, mul(mul(move(pose.x, rodY, pose.z), turnZ(pose.swing)), turnY(pose.yaw)));
      gl.uniform3f(at.tint, 0.2, 0.17, 0.16);
      for (const side of [-half, half]) { line([side, 7, 0], [side, -CORD, 4], 1.2); line([side - 3, 6, 0], [side + 3, 6, 0], 3); }
      return;
    }
    const shape = shapes[pose.index];
    const texture = art[pose.index];
    if (!texture) return;
    const roll = shape.hang === 'roll';
    const R = pose.size / 2, length = pose.size * shape.ratio;
    const centre = -(CORD + (roll ? length / 2 : R));
    const base = mul(mul(move(pose.x, rodY, pose.z), turnZ(pose.swing)), mul(mul(turnY(-Math.atan(pose.x / FAR)), turnX(roll ? TILT : TILT * 0.3)), turnY(pose.yaw)));
    const model = mul(base, move(0, centre, 0));
    gl.uniform1f(at.ghost, pose.ghost);
    gl.uniform1f(at.fade, pose.fade);

    // The hanger: a hook over the rod, then a triangle with its bar through the bangles, or one cord.
    gl.uniformMatrix4fv(at.model, false, base);
    gl.uniform3f(at.tint, 0.2, 0.17, 0.16);
    const hook: number[][] = [];
    for (let k = 0; k <= 7; k += 1) { const a = -0.5 + (k / 7) * 4.1; hook.push([0, Math.sin(a) * 8 + 0.5, Math.cos(a) * 8]); }
    for (let k = 1; k < hook.length; k += 1) line(hook[k - 1], hook[k], 1.3);
    const knot = [0, -11, 0];
    line(hook[0], knot, 1.3);
    if (roll) {
      line(knot, [0, -CORD - length - 9, 0], 1.1);
      gl.uniform3f(at.tint, 0.85, 0.63, 0.3);
      line([0, -CORD - length - 3, 0], [0, -CORD - length - 12, 0], 5);
      line([-R * 0.93, -CORD - length + 1, 0], [R * 0.93, -CORD - length + 1, 0], 2);
    } else {
      const wide = length / 2 + 9, low = centre + R * 0.9 - 4;
      line(knot, [-wide, low, 0], 1.1);
      line(knot, [wide, low, 0], 1.1);
      line([-wide, low, 0], [wide, low, 0], 1.6);
    }

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniformMatrix4fv(at.model, false, model);
    gl.uniform1i(at.roll, roll ? 1 : 0);
    gl.uniform1f(at.radius, R);
    gl.uniform1f(at.len, length);
    gl.uniform1f(at.rings, shape.rings);
    gl.uniform1f(at.tiles, shape.tiles);
    gl.uniform1f(at.from, (shape.from * Math.PI) / 180);
    gl.uniform3fv(at.tint, shape.inside);
    for (const [start, end] of shape.bands ?? [[0, 1]]) {
      gl.uniform2f(at.span, start, end);
      show(plain, 1);
      show(caps, 2);
      show(shape.rings ? fine : plain, 0);
    }

    const tail = tails[pose.index];
    if (shape.tail && tail) {
      const w = length * shape.tail.width, h = w / shape.tail.ratio;
      gl.bindTexture(gl.TEXTURE_2D, tail);
      gl.uniformMatrix4fv(at.model, false, mul(model, turnY((shape.tail.turns ? 1.15 * Math.sin(pose.yaw) : 0) - pose.yaw)));
      gl.uniform4f(at.box, 0, -R * 0.97 - h / 2, w, h);
      gl.uniform3f(at.p0, 0, 0, shape.tail.turns ? R * 0.3 : 0);
      show(few, 4);
    }
  };

  const resize = () => {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const draw = ({ width: w, height: h, rodY, rodGhost, poses, lens }: Frame) => {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Camera far in front of the middle of the stage; z = 0 maps one to one to CSS pixels.
    const far = FAR, near = 400, back = 2600;
    const project = new Float32Array([(2 * far) / w, 0, 0, 0, 0, (2 * far) / h, 0, 0, 0, 0, -(back + near) / (back - near), -1, 0, 0, (-2 * back * near) / (back - near), 0]);
    // The magnifier: the chosen point comes to the middle and everything grows round it.
    const scale = lens?.scale ?? 1;
    const closer = new Float32Array([scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, 1, 0, lens ? -scale * (2 * lens.x) / w : 0, lens ? -scale * (2 * lens.y) / h : 0, 0, 1]);
    gl.uniformMatrix4fv(at.view, false, mul(closer, mul(project, move(0, 0, -far))));
    gl.uniform3f(at.eye, 0, 0, far);
    const y = h / 2 - rodY;
    gl.uniform1i(at.art, 0);

    gl.depthMask(false);
    gl.uniform3f(at.p0, 0, 0, -120);
    for (const pose of poses) {
      const shape = shapes[pose.index];
      if (!shape || !art[pose.index]) continue;
      const roll = shape.hang === 'roll', length = pose.size * shape.ratio;
      const wide = roll ? pose.size : Math.abs(Math.sin(pose.yaw)) * pose.size + Math.abs(Math.cos(pose.yaw)) * length, tall = roll ? length : pose.size;
      gl.uniform1f(at.ghost, pose.ghost);
      gl.uniform1f(at.fade, pose.fade);
      gl.uniformMatrix4fv(at.model, false, move(pose.x + 14, y, pose.z));
      gl.uniform4f(at.box, 0, -CORD - tall * 0.56, wide * 1.55, tall * 1.3);
      show(few, 5);
    }
    gl.depthMask(true);

    gl.uniformMatrix4fv(at.model, false, move(0, 0, 0));
    gl.uniform1f(at.ghost, rodGhost);
    gl.uniform1f(at.fade, 1);
    gl.uniform3f(at.tint, 0.13, 0.11, 0.11);
    const end = Math.min(w / 2 - 14, 640);
    line([-end, y, 0], [end, y, 0], 4.5);
    for (const side of [-1, 1]) {
      line([side * end, y, 0], [side * (end + 7), y, 0], 9);
      line([side * (end - 12), y, 0], [side * (end - 12), y + rodY + 10, -30], 3);
    }
    // Far ones first, so the soft edges of the near ones lie over them.
    for (const pose of [...poses].sort((a, b) => a.z - b.z)) hang(pose, y);
  };

  resize();
  return {
    draw,
    resize,
    destroy: () => { alive = false; gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
