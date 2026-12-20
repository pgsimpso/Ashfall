// Gameplay traverses a smooth ramp. The rendered steps and planted boots
// share the height of that ramp at the centre of each tread.
function flight(x: number, z1: number, z2: number, y1: number, y2: number, width: number) {
  const count = Math.ceil(Math.abs(y2 - y1) / .134)
  const run = (z2 - z1) / count, rise = (y2 - y1) / count
  const tread = (i: number) => y1 + (i + .5) * rise
  const height = (z: number) => z <= z1 ? y1 : z >= z2 ? y2 : tread(Math.floor((z - z1) / run))
  return { x, z1, z2, y1, y2, width, count, run, rise, tread, height }
}

export type Flight = ReturnType<typeof flight>
export const steps = flight(0, 4, 14, 0, -3, 10.2)
export const descent = flight(25, -3, 13, -9, -3, 5.8)
