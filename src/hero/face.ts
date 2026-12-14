// Height, half-width, depth and centre of each horizontal section, in cm.
const profile = [
  [0, 0, 0, -6.35],
  [0.35, 1.45, 1.58, -5.94],
  [0.85, 2.58, 2.94, -5.33],
  [1.5, 3.75, 4.35, -4.64],
  [2.4, 5.13, 5.76, -3.84],
  [3.45, 6.55, 7, -3.15],
  [4.6, 7.89, 8.1, -2.55],
  [5.7, 8.97, 9.03, -2.03],
  [6.5, 9.62, 9.59, -1.73],
  [7, 9.94, 9.92, -1.52],
  [7.5, 10.19, 10.22, -1.34],
  [8, 10.41, 10.48, -1.16],
  [8.5, 10.59, 10.69, -1],
  [9, 10.76, 10.86, -0.9],
  [10, 10.98, 11.04, -0.8],
  [12, 11.25, 11.2, -0.7],
  [16, 11.6, 11.65, -0.35],
  [21, 11.1, 11.3, 0],
  [25, 8, 8, 0],
  [27, 0.1, 0.1, 0],
]

function nose(x: number, y: number) {
  return 0.66 * Math.exp(-1.05 * x * x - 0.6 * (y - 7.83) ** 2)
}

// Keep the moving eyelids and lips on the cheek surface.
export function onFace(x: number, y: number, depth: number): [number, number, number] {
  let i = 1
  while (i < profile.length - 1 && profile[i][0] < y) i++
  const a = profile[i - 1]
  const b = profile[i]
  const t = (y - a[0]) / (b[0] - a[0])
  const w = a[1] + t * (b[1] - a[1])
  const d = a[2] + t * (b[2] - a[2])
  const z = a[3] + t * (b[3] - a[3])
  const front = w > 0 ? Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) : 0
  return [x, y, z - d * front - nose(x, y) - depth]
}
