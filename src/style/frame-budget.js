// Keep sampling after the initial fast stretch. Don't spend the first slow
// window disabling the whole finish when just the shadow pass can be cheaper.
export function frameBudgetStep(step, fps, light) {
  // Never automatically shorten detail reach, disable reflections, or change
  // the selected finish. A slow machine can opt into the explicit light mode.
  if (!light && step === 0 && fps < 24) return .5;
  return step;
}

// ResizeObserver runs after the animation callback. Writing the canvas size
// there, or when automatic quality changes at the end of a frame, clears the
// completed picture. Keep it visible until the next live or fixed-step draw.
export function frameSize(view, renderer, camera, pipeline, pixelRatio) {
  let pending = true, width = 0, height = 0;
  function request() { pending = true; }
  function apply() {
    if (!pending) return;
    pending = false;
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    const sizeChanged = w !== width || h !== height;
    const ratio = pixelRatio();
    const scaleChanged = ratio !== renderer.getPixelRatio();
    if (!sizeChanged && !scaleChanged) return;
    if (scaleChanged) renderer.setPixelRatio(ratio);
    if (sizeChanged) {
      width = w;
      height = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    pipeline.resize();
  }
  return { request, apply };
}
