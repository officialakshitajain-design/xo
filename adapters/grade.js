// Applies a colour table to video frames. Uses the graphics chip, and falls back to the processor.
import { applyTable, TABLE_SIZE } from '../core/look.js';

const VERTEX = `#version 300 es
in vec2 p; out vec2 at;
void main() { at = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0, 1); }`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 at; out vec4 colour; uniform sampler2D picture; uniform sampler3D table; uniform float size;
void main() { colour = vec4(texture(table, texture(picture, at).rgb * ((size - 1.) / size) + .5 / size).rgb, 1); }`;

function graphicsGrader(table, width, height) {
  const canvas = new OffscreenCanvas(width, height);
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < Math.max(width, height)) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const texture = (kind, unit, filter) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(kind, gl.createTexture());
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(kind, side, gl.CLAMP_TO_EDGE);
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(kind, f, filter);
  };
  texture(gl.TEXTURE_3D, 1, gl.LINEAR);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, TABLE_SIZE, TABLE_SIZE, TABLE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, table);
  texture(gl.TEXTURE_2D, 0, gl.NEAREST);
  gl.uniform1i(gl.getUniformLocation(program, 'picture'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'table'), 1);
  gl.uniform1f(gl.getUniformLocation(program, 'size'), TABLE_SIZE);
  return {
    // False means the graphics chip was taken away, which phones do when memory is short.
    apply(ctx) {
      if (gl.isContextLost()) return false;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.isContextLost()) return false;
      ctx.drawImage(canvas, 0, 0);
      return true;
    },
    close: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

export function createGrader(table, width, height, { graphics = true } = {}) {
  let fast = null;
  if (graphics) try { fast = graphicsGrader(table, width, height); } catch { /* the processor does it */ }
  return {
    get usesGraphics() { return Boolean(fast); },
    apply(ctx) {
      if (fast?.apply(ctx)) return;
      fast = null;
      const image = ctx.getImageData(0, 0, width, height);
      applyTable(image.data, table);
      ctx.putImageData(image, 0, 0);
    },
    close: () => fast?.close(),
  };
}
