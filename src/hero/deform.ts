import * as T from "three"

export type WriteVertex = (index: number, x: number, y: number, z: number) => void

// Apply only the change from the neutral pose, so Blender edits stay visible.
// The motion curves use centimetres, while glTF stores metres.
export function bindMotion<Args extends unknown[]>(
  mesh: T.Mesh,
  count: number,
  pose: (write: WriteVertex, ...args: Args) => void,
  ...rest: Args
) {
  const { position, normal } = mesh.geometry.attributes
  if (position.count !== count) throw new Error(`Unexpected vertex count for ${mesh.name}`)
  for (const attribute of [position, normal]) {
    if (attribute instanceof T.BufferAttribute) attribute.setUsage(T.DynamicDrawUsage)
  }

  const offsets = new T.BufferAttribute(new Float32Array(count * 3), 3)
  pose(
    (i, x, y, z) => {
      offsets.setXYZ(
        i,
        position.getX(i) - x * 0.01,
        position.getY(i) - y * 0.01,
        position.getZ(i) - z * 0.01,
      )
    },
    ...rest,
  )
  const write: WriteVertex = (i, x, y, z) => {
    position.setXYZ(
      i,
      offsets.getX(i) + x * 0.01,
      offsets.getY(i) + y * 0.01,
      offsets.getZ(i) + z * 0.01,
    )
  }
  return (...args: Args) => {
    pose(write, ...args)
    position.needsUpdate = true
    mesh.geometry.computeVertexNormals()
  }
}
