/**
 * Draws the stack of glass bangles under the photos with plain WebGL (no 3D library, about
 * 4 KB). Returns null when the phone has no WebGL; the stand then works without it.
 */
const COLORS: Array<[number, number, number, number]> = [
  // r, g, b, glitter
  [0.88, 0.68, 0.31, 1],
  [0.83, 0.08, 0.36, 0.25],
  [0.88, 0.68, 0.31, 1],
  [0.05, 0.55, 0.42, 0.25],
  [0.88, 0.68, 0.31, 1],
];
const AROUND = 128;
const TUBE = 14;

const VERTEX = `
attribute vec2 a;
uniform float yaw, pitch, y, aspect, ring, tube, lift;
varying vec3 n, v; varying vec2 uv;
void main() {
  float s = a.x + yaw;
  vec3 c = vec3(sin(s), 0., cos(s));
  vec3 p = c * (ring + tube * cos(a.y)) + vec3(0., y + tube * 1.15 * sin(a.y), 0.);
  vec3 m = c * cos(a.y) + vec3(0., sin(a.y), 0.);
  float cp = cos(pitch), sp = sin(pitch);
  mat3 r = mat3(1., 0., 0., 0., cp, sp, 0., -sp, cp);
  p = r * p; n = r * m;
  float w = 4.2 - p.z;
  v = normalize(vec3(-p.xy, w)); uv = a;
  gl_Position = vec4(p.x * 4.2 / aspect, p.y * 4.2 + lift * w, (w - 2.) * .2 * w - .2 * w, w);
}`;

const FRAGMENT = `
precision mediump float;
uniform vec4 color;
varying vec3 n, v; varying vec2 uv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
void main() {
  vec3 N = normalize(n), V = normalize(v);
  float face = max(dot(N, V), 0.);
  float edge = pow(1. - face, 2.4);
  vec3 H1 = normalize(V + normalize(vec3(-.5, .9, .6)));
  vec3 H2 = normalize(V + normalize(vec3(.8, .3, .7)));
  float shine = pow(max(dot(N, H1), 0.), 70.) + .55 * pow(max(dot(N, H2), 0.), 36.);
  float band = smoothstep(.35, .8, N.y) * .28;
  vec2 cell = floor(vec2(uv.x * 46., uv.y * 5.));
  float spark = step(.86, hash(cell)) * pow(max(dot(N, H1), 0.), 6.) * color.a;
  float cut = color.a * .16 * sin(uv.x * 92.);
  vec3 c = color.rgb * (.34 + .62 * face + cut) + color.rgb * edge * .7 + vec3(1., .95, .9) * (shine + band * .6 + spark * 1.4);
  gl_FragColor = vec4(c, 1.);
}`;

export type Glass = { draw: (yaw: number, pitch: number) => void; resize: () => void; destroy: () => void };

export function createGlass(canvas: HTMLCanvasElement): Glass | null {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const points: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= AROUND; i += 1) {
    for (let j = 0; j <= TUBE; j += 1) {
      points.push((i / AROUND) * Math.PI * 2, (j / TUBE) * Math.PI * 2);
      if (i < AROUND && j < TUBE) {
        const at = i * (TUBE + 1) + j;
        index.push(at, at + TUBE + 1, at + 1, at + 1, at + TUBE + 1, at + TUBE + 2);
      }
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'a');
  const attribute = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const spot = { yaw: at('yaw'), pitch: at('pitch'), y: at('y'), aspect: at('aspect'), ring: at('ring'), tube: at('tube'), lift: at('lift'), color: at('color') };

  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl!.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw(yaw: number, pitch: number) {
    if (!gl || gl.isContextLost()) return;
    const aspect = canvas.width / Math.max(1, canvas.height);
    // The stack always spans the same share of the width, on a phone and on a wide screen.
    const ring = Math.min(aspect * 0.78, 1.12);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(spot.aspect, aspect);
    gl.uniform1f(spot.pitch, pitch);
    // Tipped over, the stack moves to the middle so it stays whole on the screen.
    gl.uniform1f(spot.lift, -0.46 + 0.42 * Math.min(1, Math.abs(Math.sin(pitch - 0.2)) * 1.25));
    COLORS.forEach(([r, g, b, glitter], i) => {
      const thin = glitter === 1;
      gl.uniform1f(spot.yaw, yaw * (i % 2 ? 1 : 0.92) + i);
      gl.uniform1f(spot.ring, ring * (1 - (i % 2) * 0.012));
      gl.uniform1f(spot.tube, thin ? 0.02 : 0.034);
      gl.uniform1f(spot.y, -0.04 - i * 0.056);
      gl.uniform4f(spot.color, r, g, b, glitter);
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
    });
  }

  resize();
  return { draw, resize, destroy: () => gl.getExtension('WEBGL_lose_context')?.loseContext() };
}
