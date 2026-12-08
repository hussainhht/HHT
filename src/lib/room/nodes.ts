/**
 * GLTFLoader turns a node with several primitives into a Group holding the node's name and
 * extras, with anonymous child meshes. These helpers read through that wrapper.
 */
import type { Mesh, Object3D } from 'three';

export function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true;
}

/** Nearest value of a glTF extra on the mesh or the nodes above it. */
export function meta(object: Object3D, key: string): unknown {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (node.userData[key] !== undefined) return node.userData[key];
  }
  return undefined;
}

/** Names of the mesh and its ancestors, including the unsanitised glTF names. */
export function nodeNames(object: Object3D): string[] {
  const names: string[] = [];
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (typeof node.userData.name === 'string') names.push(node.userData.name);
    if (node.name) names.push(node.name);
  }
  return names;
}

export function visibleInRoom(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}
