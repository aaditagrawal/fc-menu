import type { WebGLRenderer } from "three";

// The Android emulator's SwiftShader translator can render valid pixels but
// present an empty WebGL surface. Only that driver needs a CPU-backed blit.
export function androidSoftwareDisplay(renderer: WebGLRenderer) {
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  if (
    !info ||
    !/Android Emulator.*SwiftShader/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  )
    return null;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!ctx) return null;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transform:scaleY(-1)";
  renderer.domElement.after(canvas);
  let pixels: ImageData | undefined, bytes: Uint8Array<ArrayBufferLike> | undefined;
  return {
    present() {
      const width = gl.drawingBufferWidth,
        height = gl.drawingBufferHeight;
      if (!width || !height) return;
      if (!pixels || !bytes || pixels.width !== width || pixels.height !== height) {
        canvas.width = width;
        canvas.height = height;
        pixels = ctx.createImageData(width, height);
        bytes = new Uint8Array(pixels.data.buffer);
      }
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      ctx.putImageData(pixels, 0, 0);
    },
    dispose() {
      canvas.remove();
    },
  };
}
