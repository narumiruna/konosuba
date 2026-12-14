import * as T from "three"
import { glint, gold, ink, leather, Part, skin, type XYZ } from "../model"

const wood = 0x86402c

export function staff(elbow: T.Object3D, material: T.Material) {
  const p = new Part()
  p.loft(wood, [
    [0, -95, 0, 1.42],
    [0, -85, 0, 1.54],
    [0.24, -54, 0, 1.47],
    [-0.22, -31, 0.2, 1.81],
    [0, -25, 0, 1.84],
    [0, 22, 0, 1.89],
    [0.22, 47, 0, 2.13],
    [0, 55, 0, 2.86],
    [0, 61.4, 0, 3.8],
    [0, 63, 0, 3],
  ])
  p.rod(gold, [0, -99, 0], [0, -90, 0], 1.64, 1.95)
  p.rod(leather, [0, -89.98, 0], [0, -88.12, 0], 1.85)
  p.rod(0x48405a, [0, -19, 0], [0, 16, 0], 2.14)
  for (let i = -6; i <= 5; i++) p.rod(ink, [0, 3 * i, 0], [0, 3 * i + 0.53, 0], 2.22)
  for (const y of [-20.1, 15.9]) p.rod(gold, [0, y, 0], [0, y + 1.18, 0], 2.36)
  // Leather palm and curled fingertips travel with the grip, not the sleeve.
  p.oval(ink, [-1.83, 0, 0.51], [2.87, 4.52, 3.25])
  for (let i = 0; i < 4; i++) {
    const y = 3.05 - 2.01 * i
    p.oval(skin, [1.03, y, -1.68], [2.51, 1, 0.99], 0.07)
    p.oval(skin, [2.13, y, -0.32], [1.15, 1, 1.81])
  }
  p.oval(skin, [0.82, 2.3, 1.89], [2.63, 1.29, 1.36], 0.54)
  // The carved hook turns back over the stone but does not touch it.
  p.loft(
    wood,
    [
      [0, 55.46, 0, 2.78],
      [0.17, 61.5, 0, 4.09],
      [10.4, 65.45, 0, 4.87, 3.68],
      [15.47, 70.13, 0, 4.33, 3.66],
      [17.09, 76.49, 0, 3.86, 3.26],
      [16.48, 81.04, 0, 3.91, 3.26],
      [13.45, 86.67, 0, 4.21, 3.49],
      [8.78, 90.84, 0, 5.51, 3.51],
      [5.3, 92.92, 0, 4.7, 2.98],
      [4, 93.65, 0, 0.78],
    ],
    18,
  )
  p.loft(
    wood,
    [
      [-5.38, 83.17, 0, 0.08],
      [-2.39, 87.34, 0, 3.11, 2.53],
      [2.31, 90.02, 0, 5.47, 3.62],
      [4.53, 94.02, 0, 5.17, 3.17],
      [5.8, 97.99, 0, 3.37, 2.33],
      [8.24, 104.01, 0, 0.06],
    ],
    12,
  )
  for (const s of [-1, 1]) {
    p.cord(
      0xb35d33,
      [
        [2, 60, s * 3.28],
        [12.7, 66.77, s * 3.32],
        [16.5, 74, s * 3.3],
        [15.7, 82, s * 3.18],
        [12.47, 87.15, s * 3.34],
        [6.16, 91.07, s * 3.45],
      ],
      0.26,
    )
    p.cord(
      0xab532c,
      [
        [0, 21, s * 1.86],
        [0.53, 43, s * 2.13],
        [-0.37, 56.8, s * 2.99],
      ],
      0.18,
    )
  }
  for (const [x, y] of [
    [3.46, 62.24],
    [9.48, 64.86],
  ]) {
    const ring = (offset: number): XYZ => [x + offset * 0.89, y + offset * 0.46, 0]
    p.rod(0x542139, ring(-1.75), ring(1.68), 4.24)
    p.rod(gold, ring(-1.12), ring(1.05), 4.41)
    p.rod(glint, ring(0.72), ring(1.08), 4.46)
  }
  const grip = p.finish(elbow, material)
  grip.position.set(1.57, -30.93, -1.01)
  const orb = new Part()
  orb.add(new T.SphereGeometry(0.066, 32, 24), 0xff2145, 2)
  const jewel = orb.finish(grip, material)
  jewel.scale.setScalar(100)
  jewel.position.set(2.3, 75, 0)
  return { grip, jewel }
}
