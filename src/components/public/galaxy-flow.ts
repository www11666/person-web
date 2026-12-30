/** A single point draw advances every star along the same curved galactic plane. */
export function galaxyFlow(canvas: HTMLCanvasElement, count: number) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  function shader(type: number, source: string) {
    const item = gl!.createShader(type)!;
    gl!.shaderSource(item, source);
    gl!.compileShader(item);
    return item;
  }
  const vertex = shader(gl.VERTEX_SHADER, `
    precision highp float;
    attribute vec4 seed;
    uniform float time, ratio, pull;
    uniform vec2 screen, pointer;
    varying vec4 tint;
    void main() {
      float depth = seed.z;
      float u = fract(seed.x + time * (.0025 + depth * depth * .022));
      float lane = seed.y - .5;
      float spread = sign(lane) * (.021 + .78 * pow(abs(lane)*2., 3.4));
      float wave = sin(u*13. + lane*23. + time*.12) * (.008 + .012*depth);
      float v = .86 - u*.78 + .055*sin(u*9.) + spread + wave;
      vec2 pos = vec2(u, fract(v)) * screen;
      vec2 delta = pointer - pos;
      float reach = min(190., screen.x*.34);
      float weight = 1. - smoothstep(0., reach, length(delta));
      pos += delta * weight * pull * (.26 + .42*depth);
      gl_Position = vec4(pos/screen*vec2(2.,-2.) + vec2(-1.,1.),0.,1.);
      float bright = pow(seed.w, 4.);
      gl_PointSize = max(1., (.45 + bright*(.85+depth)) * ratio);
      vec3 color = mix(vec3(.67,.81,1.), vec3(1.,.85,.64), step(.78, seed.w)*(1.-smoothstep(.12,.62,u)));
      tint = vec4(color, (.08 + bright*.55) * clamp(screen.x*screen.y/1400000.,.33,1.));
    }`);
  const fragment = shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec4 tint;
    void main(){
      float falloff = 1.-smoothstep(.12,.52,length(gl_PointCoord-.5));
      gl_FragColor = vec4(tint.rgb,tint.a*falloff);
    }`);
  const program = gl.createProgram()!;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  const seeds = new Float32Array(count * 4);
  let state = 7919;
  for (let i = 0; i < seeds.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    seeds[i] = state / 4294967296;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  const seed = gl.getAttribLocation(program, "seed");
  gl.enableVertexAttribArray(seed);
  gl.vertexAttribPointer(seed, 4, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const time = uniform("time"), ratio = uniform("ratio"), screen = uniform("screen");
  const pointer = uniform("pointer"), pull = uniform("pull");
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    resize(width: number, height: number, dpr: number) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(screen, width, height);
      gl.uniform1f(ratio, dpr);
    },
    draw(seconds: number, x: number, y: number, strength: number) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(time, seconds);
      gl.uniform2f(pointer, x, y);
      gl.uniform1f(pull, strength);
      gl.drawArrays(gl.POINTS, 0, count);
    },
    dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); },
  };
}
