import type { BufferGeometry, Material, Object3D, Texture } from 'three';

function isTexture(v: unknown): v is Texture {
  return !!v && typeof v === 'object' && (v as { isTexture?: boolean }).isTexture === true;
}

function disposeMaterial(m: Material): void {
  for (const value of Object.values(m)) {
    if (isTexture(value)) value.dispose();
  }
  m.dispose();
}

/** Recursively disposes geometries, materials and textures under `root` and detaches it. */
export function disposeObject3D(root: Object3D): void {
  root.traverse((node) => {
    const mesh = node as Object3D & { geometry?: BufferGeometry; material?: Material | Material[] };
    mesh.geometry?.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach(disposeMaterial);
    else if (mat) disposeMaterial(mat);
  });
  root.removeFromParent();
}
