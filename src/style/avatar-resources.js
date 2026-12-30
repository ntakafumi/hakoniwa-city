// Each GLB load creates an independent scene. Only traverse the detached
// character, never the player (which also owns the built-in guide).
// Geometry, materials, maps and skeletons can be shared within one GLB.
export function disposeAvatar(root) {
  const resources = new Set();
  root.traverse(o => {
    if (o.isInstancedMesh) resources.add(o);
    if (o.skeleton) resources.add(o.skeleton);
    if (o.geometry) resources.add(o.geometry);
    for (const mat of [o.material, o.customDepthMaterial, o.customDistanceMaterial].flat()) {
      if (!mat || resources.has(mat)) continue;
      resources.add(mat);
      // Town lighting is bound through shader uniforms. Only the GLB's
      // own texture slots belong to the avatar. The scene owns the sky.
      for (const [key, value] of Object.entries(mat)) {
        if (value?.isTexture && key !== 'envMap') resources.add(value);
      }
    }
  });
  for (const resource of resources) resource.dispose();
}
