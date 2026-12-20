type N = number
function flight(x: N, z1: N, z2: N, y1: N, y2: N, width: N) {
  const count = Math.ceil(Math.abs(y2 - y1) / .134), run = (z2 - z1) / count, rise = (y2 - y1) / count, tread = (i: N) => y1 + (i + .5) * rise
  return { x, z1, z2, y1, y2, width, count, run, rise, tread, height: (z: N) => z <= z1 ? y1 : z >= z2 ? y2 : tread(Math.floor((z - z1) / run)) }
}
export type Flight = ReturnType<typeof flight>
export const steps = flight(0, 4, 14, 0, -3, 10.2), descent = flight(25, -3, 13, -9, -3, 5.8)
