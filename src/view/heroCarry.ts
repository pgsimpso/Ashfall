import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { Investigator } from '../art/investigator.ts'
import { clamp as C, lerp as L, ramp as R } from '../game/math.ts'
import type { strideSample } from './capture.ts'
import { damp, mix3 as M, type Pose } from './motion.ts'

type N = number
type X = [N, N, N]
type Sample = ReturnType<typeof strideSample>

const { abs, atan2, cos, hypot, max, PI, sin, sqrt } = Math

// Investigator arm proportions (must match rig() call in src/art/investigator.ts)
const SH_R: X = [.219, .5, -.017]
const ARM_U = .326
const ARM_L = .361

const _up = new Vector3(0, 1, 0)
const _eu = new Euler()
const _m4 = new Matrix4()
const _qChest = new Quaternion()
const _qFore = new Quaternion()
const _qForeInv = new Quaternion()
const _qHand = new Quaternion()
const _qHanger = new Quaternion()
const _qSpin = new Quaternion()
const _sh = new Vector3()
const _pole = new Vector3()
const _tmp = new Vector3()
const _dr = new Vector3()
const _el = new Vector3()
const _f = new Vector3()
const _uLoc = new Vector3()
const _xAxis = new Vector3()
const _yAxis = new Vector3()
const _zAxis = new Vector3()
const _y0 = new Vector3()
const _z0 = new Vector3()

/**
 * Exact 2-bone IK forearm direction (elbow -> wrist) in pelvis space,
 * matching Limb.pose() in src/art/rig.ts and upperBody() in src/view/motion.ts.
 */
export function solveForearmDir(
  torso: X,
  shoulderLocal: X,
  hand: X,
  fallbackPole: X,
  elbowHint?: X,
  elbowWeight = 0,
  out = new Vector3(),
): Vector3 {
  _qChest.setFromEuler(_eu.set(torso[0], torso[1], torso[2], 'YXZ'))
  _sh.set(shoulderLocal[0], shoulderLocal[1], shoulderLocal[2]).applyQuaternion(_qChest)
  if (elbowHint && elbowWeight > 0) {
    _pole.set(elbowHint[0], elbowHint[1], elbowHint[2]).sub(_sh).normalize()
      .lerp(_tmp.set(fallbackPole[0], fallbackPole[1], fallbackPole[2]).normalize(), 1 - elbowWeight)
  } else {
    _pole.set(fallbackPole[0], fallbackPole[1], fallbackPole[2])
  }
  _dr.set(hand[0], hand[1], hand[2]).sub(_sh)
  const d = C(_dr.length(), abs(ARM_U - ARM_L) + .001, ARM_U + ARM_L - .0001)
  const k = (ARM_U * ARM_U - ARM_L * ARM_L + d * d) / (2 * d)
  _dr.normalize()
  _el.copy(_pole).addScaledVector(_dr, -_dr.dot(_pole))
  if (_el.lengthSq() < 1e-8) _el.set(0, 0, 1)
  _el.normalize().multiplyScalar(sqrt(max(0, ARM_U * ARM_U - k * k))).addScaledVector(_dr, k)
  return out.copy(_dr).multiplyScalar(d).sub(_el).normalize()
}

/**
 * Compute an anatomically aligned pelvis-space YXZ Euler for the investigator's
 * right hand (holding the axe) from the solved forearm direction.
 *
 * Right glove local frame (src/art/investigator.ts):
 *   +X = front of fist / knuckles / axe cutting blade (forearm continuation before ulnar tilt)
 *   +Y = thumb / axe shaft toward head
 *   +Z = back of hand (dorsum)
 *
 * Keeps the forearm strictly in the wrist's natural radial/ulnar XY plane (zero sideways
 * wrist break), tilted by natural ulnar deviation `ulnar` and forearm cant `cant`.
 */
export function alignRightAxeGrip(forearmDir: Vector3, ulnar: N, cant: N): X {
  _f.copy(forearmDir).normalize()
  // Neutral back-of-hand faces outward right (+X in pelvis space).
  _z0.set(1, 0, 0).addScaledVector(_f, -_f.x)
  if (_z0.lengthSq() < 1e-6) _z0.set(0, 0, 1).addScaledVector(_f, -_f.z)
  _z0.normalize()
  _y0.crossVectors(_z0, _f).normalize()

  // Apply forearm cant (positive tilts the axe head slightly outward away from the shoulder/helmet).
  const cc = cos(cant), sc = sin(cant)
  _yAxis.copy(_y0).multiplyScalar(cc).addScaledVector(_z0, sc)
  _zAxis.copy(_z0).multiplyScalar(cc).addScaledVector(_y0, -sc)

  // Apply natural ulnar deviation in the radial/ulnar plane (tilts shaft forward/down toward forearm).
  const cu = cos(ulnar), su = sin(ulnar)
  _xAxis.copy(_f).multiplyScalar(cu).addScaledVector(_yAxis, -su)
  _y0.copy(_yAxis).multiplyScalar(cu).addScaledVector(_f, su)
  _yAxis.copy(_y0)

  _m4.makeBasis(_xAxis, _yAxis, _zAxis)
  _eu.setFromRotationMatrix(_m4, 'YXZ')
  return [_eu.x, _eu.y, _eu.z]
}

export interface CarryGripParams {
  ulnar: N
  cant: N
}

/**
 * Re-align a pose's right axe grip after post-carry hand adjustments (e.g. stair blade lift).
 */
export function realignRightAxeGrip(p: Pose, ulnar: N, cant: N) {
  const rFallback: X = [.49, -.5, 1 - .36 * R(.6, 1.04, p.right[1])]
  const rFore = solveForearmDir(p.torso, SH_R, p.right, rFallback, p.elbowR, p.elbows ?? 0, _f)
  p.grip = alignRightAxeGrip(rFore, ulnar, cant)
}

/**
 * Shape the investigator's locomotion dual-carry (left lantern, right pick-head axe)
 * from the CMU Graphics Lab walk (07_01) and run (09_01) captures.
 *
 * Real biomechanics of running while carrying a hanging lantern + heavy one-handed axe:
 * - Both hands stay inline with or slightly inward of their elbows in both root and chest
 *   space (no outward wrist flare even under torso counter-twist, guard, or strafing).
 * - Left arm (lantern) hangs relaxed beside the left hip at idle (~65° bend), moves slightly
 *   forward in walk, and settles into a shock-absorbing waist/lower-rib carry (~85–102° bend)
 *   during jog/sprint so the forearm tracks nearly horizontal, the lantern stays visible and
 *   clear of the legs across all 360° sprint angles and stair flights, and the brass ring
 *   seats cleanly inside the pronated fist.
 * - Right arm (heavy pick-head axe) carries comfortably by the right flank and counter-pumps
 *   with weight-damped CMU cadence and a firm battle grip (~24–30° ulnar deviation) so the
 *   blazing axe angles forward-and-up rather than poking horizontally like a lance.
 */
export function applyHeroCarry(
  I: Pose,
  gm: Sample,
  A: N,
  fw: N,
  rt: N,
  run: N,
  sp: N,
  o: N,
  eg: N,
  br: N,
  rdW = 0,
): CarryGripParams {
  const { torso: it, head: ih, left: il, right: iq } = I
  const { left: ml, right: mr, elbowL: eL, elbowR: eR } = gm
  const pm = run * A
  const wk = (1 - run) * A
  const runLift = R(.02, .72, run)
  const savedGrip: X = [I.grip[0], I.grip[1], I.grip[2]]

  // Torso & head lean/counter-twist from CMU mocap
  I.height -= sp * .011
  it[0] -= .146 * sp * fw
  it[1] += .133 * rt * A + .34 * (gm.torso[1] + .052) * sp
  it[2] -= .065 * rt * A
  ih[0] += .17 * sp * fw
  ih[1] -= .145 * rt * A + .28 * (gm.torso[1] + .052) * sp

  // Torso yaw compensation for elbow lateral placement:
  // In chest space, x_chest = x*cos(ty) - z*sin(ty). Shifting elbows by +k*sin(ty)
  // keeps each forearm inline with its elbow in BOTH root space and chest space.
  const sinTY = sin(it[1])

  // --- LEFT ARM (LANTERN) ---
  // CMU walk (07_01) means: left=[-0.255,-0.101,-0.08], elbowL=[-0.258,0.187,0.034]
  // CMU run  (09_01) means: left=[-0.159, 0.191,-0.222], elbowL=[-0.262,0.212,0.076]
  const strafeClear = abs(rt) * A
  const leftLead = R(0, 1, -rt) * A
  const fwdLead = R(0, 1, fw) * pm
  const backMove = R(0, 1, -fw) * A
  const backRun = backMove * run
  const stairL = o * (1 - rdW)

  // Walk: hip/waist-forward lantern carry clearing the left thigh cleanly.
  const lWalkX = -.375 + .13 * (ml[0] + .255)
  const lWalkY = .185 + .065 * backMove + .18 * (ml[1] + .101)
  const lWalkZ = -.375 - .03 * backMove + .17 * (ml[2] + .08)

  // Jog / Sprint: waist/lower-rib shock-absorbing carry. Raising hand & elbow together
  // keeps elbow flexion natural (~85–102°) with forearm nearly horizontal while clearing the
  // knees across all 360° locked sprint angles and steep stair treads.
  const diagClear = (leftLead * (.5 + .5 * fwdLead) + .35 * strafeClear * fwdLead) * pm
  const lRunX = -.378 - .04 * strafeClear - .05 * diagClear - .03 * backRun + .11 * (ml[0] + .159)
  const lRunY = .275 + .055 * sp + .045 * strafeClear + .08 * diagClear + .10 * backRun + .14 * (ml[1] - .191)
  const lRunZ = -.42 - .045 * sp - .045 * diagClear - .04 * backRun + .18 * (ml[2] + .222)

  const lTargetX = L(lWalkX, lRunX, runLift) - .045 * stairL
  const lTargetY = L(lWalkY, lRunY, runLift) + (.23 - .03 * runLift) * stairL
  const lTargetZ = L(lWalkZ, lRunZ, runLift) - .04 * stairL
  const liftA = R(0, .72, A)
  il[0] = L(il[0], lTargetX, liftA)
  il[1] = L(il[1], lTargetY, liftA)
  il[2] = L(il[2], lTargetZ, liftA)

  // Left elbow tracks at or outside hand X in both root space and chest space.
  const egIdle = eg * (1 - A) * (1 - rdW)
  const eLTwist = C(.42 * sinTY, -.13, 0)
  const eLIdleX = L(-.385, -.395, egIdle) + eLTwist * (1 - A)
  const eLIdleY = L(.215, .23, egIdle)
  const eLIdleZ = L(.01, -.02, egIdle)
  const eLMoveX = L(-.405, -.42 - .055 * strafeClear - .055 * diagClear - .03 * backRun, runLift)
    - .05 * stairL + eLTwist * A - .045 * max(0, rt) * A
  const eLMoveY = L(.23, .28 + .04 * sp + .045 * diagClear + .04 * backRun, runLift) + (.17 - .025 * runLift) * stairL
  const eLMoveZ = L(.005, -.025 - .025 * sp - .025 * diagClear, runLift) - .035 * stairL
  I.elbowL = [
    L(eLIdleX, eLMoveX, liftA) + .15 * (eL[0] + .26) * A,
    L(eLIdleY, eLMoveY, liftA) + .22 * (eL[1] - .20) * A,
    L(eLIdleZ, eLMoveZ, liftA) + L(.28, .24, run) * (eL[2] - .055) * A,
  ]

  // --- RIGHT ARM (PICK-HEAD AXE) ---
  // CMU walk (07_01) means: right=[0.255,-0.123,-0.076], elbowR=[0.253,0.187,0.061]
  // CMU run  (09_01) means: right=[0.234, 0.076,-0.166], elbowR=[0.256,0.225,0.128]
  // Heavy one-handed axe stays close to the right flank with hand inline/inward of elbow
  // and pommel well clear of hip pouches and thighs.
  const rWalkX = .33 + .14 * (mr[0] - .255)
  const rWalkY = -.035 + .34 * (mr[1] + .123)
  const rWalkZ = -.19 + .38 * (mr[2] + .076)

  const rRunX = .332 + .02 * strafeClear + .12 * (mr[0] - .234)
  const rRunY = .05 + .04 * sp + .38 * (mr[1] - .076)
  const rRunZ = -.20 - .02 * sp + .46 * (mr[2] + .166)

  const rTargetX = L(rWalkX, rRunX, run)
  const rTargetY = L(rWalkY, rRunY, run) + .085 * o
  const rTargetZ = L(rWalkZ, rRunZ, run)
  iq[0] = L(iq[0], rTargetX, A)
  iq[1] = L(iq[1], rTargetY, A)
  iq[2] = L(iq[2], rTargetZ, A)

  // Right elbow stays at or outside hand X in both root space and chest space.
  const eRShift = C(.34 * sinTY, 0, .11)
  const eRIdleX = L(.36, .39, egIdle) + eRShift * (1 - A)
  const eRIdleY = L(.205, .215, egIdle)
  const eRIdleZ = L(.035, .07, egIdle)
  const eRMoveX = L(.36, .395 + .025 * strafeClear, run) + eRShift * A
  const eRMoveY = L(.205, .225 + .02 * sp, run)
  const eRMoveZ = L(.05, .09, run)
  I.elbowR = [
    L(eRIdleX, eRMoveX, A) + .22 * (eR[0] - .255) * A,
    L(eRIdleY, eRMoveY, A) + .36 * (eR[1] - .21) * A,
    L(eRIdleZ, eRMoveZ, A) + L(.40, .46, run) * (eR[2] - .095) * A,
  ]

  I.elbows = (.94 * A + .88 * (1 - A)) * (1 - rdW)

  // --- ANATOMICAL RIGHT WRIST (AXE GRIP) ---
  // Solve exact right forearm direction and compute zero-sideways-break wrist orientation.
  const rFallback: X = [.49, -.5, 1 - .36 * R(.6, 1.04, iq[1])]
  const rFore = solveForearmDir(it, SH_R, iq, rFallback, I.elbowR, I.elbows, _f)

  // Grounded battle-axe ulnar deviation:
  // - Idle/walk: comfortable heavy carry (~26° ulnar -> axe rests forward-downward, pommel clear)
  // - Guard: poised ~16° combat stance clear of helmet/scarf
  // - Jog/sprint: firm ~24–29° grip with subtle inertial pitch lag so the blazing axe angles
  //   forward-and-up (~20–38° above horizontal) instead of pointing flat like a lance.
  const swingFwd = C(-(mr[2] + .166) * 4.5, -1, 1) * pm
  const walkFwd = C(-(mr[2] + .076) * 3.0, -1, 1) * wk
  const idleUlnar = L(.46 + br * .02, .28, eg * (.917 - .59 * A))
  const moveUlnar = L(.45 - .05 * walkFwd, .40 + .02 * sp + .07 * swingFwd, run)
  const ulnar = C(L(idleUlnar, moveUlnar, A) - .18 * o, .18, .72)

  // Controlled outward cant keeps both the blazing head and the rear pommel clear of torso/legs
  // while keeping a clean, grounded silhouette from both chase and side cameras.
  const idleCant = L(.34, .34, eg * (.917 - .59 * A))
  const moveCant = L(.35, .36 + .02 * sp, run)
  const cant = L(idleCant, moveCant, A)

  const aligned = alignRightAxeGrip(rFore, ulnar, cant)
  I.grip = rdW > 0 ? M(aligned, savedGrip, rdW) : aligned
  return { ulnar, cant }
}

/**
 * Align the investigator's left wrist anatomically with the left forearm AND orient the
 * hanging lantern hanger under gravity + inertial pendulum swing with zero singularities,
 * zero combat flips, and clean brass-ring seating inside the gripping fingers.
 */
export function alignLeftWristAndLantern(
  m: Investigator,
  p: Pose,
  fo: N,
  df: boolean,
  ca: N,
  kn: N,
  A: N,
  run: N,
  gp: N,
  t: N,
  dt: N,
  sx: N,
  sz: N,
  ry: N,
): N {
  const { chest, left, lamp: lp } = m

  // Pelvis-space quaternion of left forearm (left.lower).
  // Because Limb.pose() computes left.lower via setFromUnitVectors((0,-1,0), fore),
  // _qFore is smooth and singularity-free across the entire arm workspace (except straight up).
  _qFore.copy(chest.quaternion).multiply(left.upper.quaternion).multiply(left.lower.quaternion)
  _f.set(0, -1, 0).applyQuaternion(_qFore).normalize()

  // Left glove local axes (with gr rotated [0,0,+pi2] in investigator.ts):
  //   +Y = wrist entry (points back up the forearm toward the elbow)
  //   -Y = front of fist / curled fingers
  //   +Z = back of hand (dorsum)
  //   -X = thumb side; fingers wrap around local X axis
  //
  // Twist smoothly around the forearm axis:
  // - Hanging down or swinging back (fwd -> 0): neutral suitcase grip (twist = -(PI/2 + 0.25)),
  //   completely singularity-free even when swinging wide/back in light/heavy attacks.
  // - Carrying forward (fwd -> 1): pronate smoothly to align the dorsum slightly outward of
  //   world UP (+Y) projected into forearm space, so the palm faces down over the lantern ring
  //   and the fist's finger-wrap X axis stays nearly horizontal regardless of lateral arm swing.
  const fwd = R(.08, .85, -_f.z) * (1 - R(.72, .95, abs(_f.y)))
  const neutralTwist = -(PI / 2 + .28)
  let twist = neutralTwist
  if (fwd > 0) {
    _uLoc.copy(_up).applyQuaternion(_qForeInv.copy(_qFore).invert())
    if (_uLoc.x * _uLoc.x + _uLoc.z * _uLoc.z > 1e-4) {
      // Angle around forearm Y aligning local +Z (dorsum) with projected world +Y,
      // wrapped continuously to the branch closest to neutralTwist plus a 0.14 rad outward roll.
      const rawUp = atan2(_uLoc.x, _uLoc.z) + .14
      const upTwist = neutralTwist + (((rawUp - neutralTwist) % (2 * PI) + 3 * PI) % (2 * PI) - PI)
      twist = L(neutralTwist, upTwist, fwd)
    }
  }
  _qSpin.setFromAxisAngle(_up, twist)
  _qHand.copy(_qFore).multiply(_qSpin)

  // Apply local rotation to left.end relative to left.lower (remains forearm-aligned even
  // during somersault rolls and death collapse, while lamp.hanger preserves the roll-tuck
  // pelvis-space clearance envelope).
  left.end.quaternion.copy(_qFore).invert().multiply(_qHand)

  // --- GRAVITY-ALIGNED LANTERN HANGER WITH CONTINUOUS 180°-SYMMETRIC RING TRACKING ---
  // The brass torus ring & hexagonal lantern are 180°-symmetric around Y, so tracking the
  // nearest mod-PI angle of the fist's finger-wrap axis (_xAxis) projected onto horizontal XZ
  // keeps the ring seated cleanly inside the curled fingers with zero branch-cut flips.
  _xAxis.set(1, 0, 0).applyQuaternion(_qHand)
  const hx = -_xAxis.x, hz = _xAxis.z, hLen = hypot(hx, hz)
  let nextRy = ry
  if (hLen > .08) {
    const target = atan2(hz, hx)
    if (!Number.isFinite(nextRy)) {
      nextRy = .43 + (((target - .43) % PI + 1.5 * PI) % PI - PI / 2)
    } else {
      const diff = ((target - nextRy) % PI + 1.5 * PI) % PI - PI / 2
      const rate = dt > 0 && dt < .15 ? damp(dt, 24 * C((hLen - .08) / .35)) : 1
      nextRy += diff * rate
    }
  } else if (!Number.isFinite(nextRy)) {
    nextRy = .43
  }

  const foldDelta = ((.43 - nextRy) % PI + 1.5 * PI) % PI - PI / 2
  const ringYaw = nextRy + foldDelta * fo
  const lo = (1 - fo) * (1 - kn)
  const pendX = -(df ? 1.48 : .66) * fo - .633 * ca - .145 * A * cos(gp) + sz * lo
  const pendZ = sin(t * 1.9) * .052 + .115 * sin(gp) * A + sx * lo - .11 * run * lo - .08 * lo * (1 - R(.03, .32, p.left[1]))

  _qSpin.setFromEuler(_eu.set(0, ringYaw, 0, 'YXZ'))
  _qHanger.setFromEuler(_eu.set(pendX, 0, pendZ, 'YXZ')).multiply(_qSpin)
  lp.hanger.quaternion.copy(_qHand).invert().multiply(_qHanger)
  return nextRy
}
