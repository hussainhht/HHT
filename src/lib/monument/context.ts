/**
 * The scene's WebGL context, or null when the visitor is better off with the stills. The same context is tested here and
 * drawn on later: opening one is the slowest step of a cold visit, so there is never a throwaway.
 */
export function openContext(anyRenderer = false): WebGL2RenderingContext | null {
  const gl = document.createElement('canvas').getContext('webgl2', {
    alpha: false, antialias: true, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !anyRenderer,
  });
  if (!gl || anyRenderer) return gl;
  // Software renderers draw this at a few frames a second.
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))) {
    closeContext(gl);
    return null;
  }
  return gl;
}

export function closeContext(gl: WebGL2RenderingContext): void {
  if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
}
