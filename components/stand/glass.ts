/**
 * Draws the stack of glass bangles under the photos with plain WebGL (no 3D library, about
 * 4 KB). Returns null when the phone has no WebGL; the stand then works without it.
 */
const COLORS: Array<[number, number, number, number]> = [
  // r, g, b, how much it looks like cut gold
  [0.88, 0.68, 0.31, 1],
  [0.84, 0.08, 0.37, 0],
  [0.88, 0.68, 0.31, 1],
  [0.05, 0.56, 0.43, 0],
  [0.88, 0.68, 0.31, 1],
  [0.36, 0.26, 0.8, 0],
  [0.88, 0.68, 0.31, 1],
];
const AROUND = 220;
const TUBE = 22;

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
precision highp float;
uniform vec4 color;
varying vec3 n, v; varying vec2 uv;
void main() {
  // Gold is cut in fine slanting lines; glass is plain. Both use smooth waves, so there are no hard blocks.
  float wave = sin(uv.x * 90. + uv.y * 2.);
  vec3 N = normalize(n + color.a * .22 * wave * normalize(cross(n, vec3(0., 1., .01))));
  vec3 V = normalize(v);
  float face = max(dot(N, V), 0.);
  float edge = pow(1. - face, 2.2);
  vec3 H1 = normalize(V + normalize(vec3(-.45, .8, .75)));
  vec3 H2 = normalize(V + normalize(vec3(.75, .25, .8)));
  float shine = pow(max(dot(N, H1), 0.), mix(90., 34., color.a)) * mix(1., .75, color.a) + .45 * pow(max(dot(N, H2), 0.), 30.);
  float soft = smoothstep(.1, 1., N.y) * .16;
  vec3 c = color.rgb * (.3 + .66 * face) + color.rgb * edge * .55 + vec3(1., .95, .9) * (shine + soft);
  gl_FragColor = vec4(c, 1.);
}`;

/** Everything is given in pixels of the stage, so the hoop always lines up with the photos. */
export type Pose = { yaw: number; pitch: number; radius: number; centerY: number };
export type Glass = { draw: (pose: Pose) => void; resize: () => void; destroy: () => void };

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

  function draw({ yaw, pitch, radius, centerY }: Pose) {
    if (!gl || gl.isContextLost() || !canvas.clientHeight) return;
    const half = canvas.clientHeight / 2;
    const ring = radius / half;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(spot.aspect, canvas.width / canvas.height);
    gl.uniform1f(spot.pitch, pitch);
    gl.uniform1f(spot.lift, 1 - centerY / half);
    COLORS.forEach(([r, g, b, gold], i) => {
      gl.uniform1f(spot.yaw, yaw * (i % 2 ? 1 : 0.9) + i);
      gl.uniform1f(spot.ring, ring);
      gl.uniform1f(spot.tube, ring * (gold ? 0.026 : 0.044));
      gl.uniform1f(spot.y, ring * 0.078 * (i - (COLORS.length - 1) / 2));
      gl.uniform4f(spot.color, r, g, b, gold);
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
    });
  }

  resize();
  return { draw, resize, destroy: () => gl.getExtension('WEBGL_lose_context')?.loseContext() };
}
