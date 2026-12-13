// Keep sampling after the initial fast stretch. Don't spend the first slow
// window disabling the whole finish when just the shadow pass can be cheaper.
export function frameBudgetStep(step, fps, light) {
  if (light || step === 1) return fps < 20 ? 2 : step;
  if (fps < 24) return 1;
  if (step === 0 && fps < 30) return .5;
  return step;
}
