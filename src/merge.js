// "extends" lets a preset build on another. The child's values override the parent's (objects recursively, arrays whole).
export function mergePreset(base, child) {
  const out = structuredClone(base);
  const merge = (target, source) => {
    for (const [k, v] of Object.entries(source)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) merge(target[k], v);
      else target[k] = structuredClone(v);
    }
  };
  merge(out, child);
  return out;
}
