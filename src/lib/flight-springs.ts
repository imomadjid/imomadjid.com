import type { TransitionConfig } from '#/lib/transition'

/** A damped spring: its natural frequency in radians a second, and its damping ratio. */
export type Spring = { omega: number; zeta: number }

/**
 * The spring a transition describes, set by response and damping ratio as Apple's are:
 * `visualDuration` (or an easing's `duration`) is the response, and the ratio is 1 less bounce,
 * so a bounce of 0 settles without overshoot. A critically damped spring is about 1.4% short of
 * its target one response in, so the response is close to how long the move looks.
 */
export function springOf(config: TransitionConfig, scale = 1): Spring {
  if (config.type === 'easing') return responseSpring(config.duration * scale, 1)
  if (config.visualDuration !== undefined)
    return responseSpring(config.visualDuration * scale, 1 - (config.bounce ?? 0))
  const mass = config.mass ?? 1
  const stiffness = config.stiffness ?? 100
  const damping = config.damping ?? 10
  return {
    omega: Math.sqrt(stiffness / mass) / scale,
    zeta: damping / (2 * Math.sqrt(stiffness * mass)),
  }
}

/** How long `config`'s spring takes to respond, in seconds: what it looks like it takes. */
export const springResponse = (config: TransitionConfig) => (2 * Math.PI) / springOf(config).omega

function responseSpring(response: number, ratio: number): Spring {
  return { omega: (2 * Math.PI) / Math.max(response, 1e-3), zeta: Math.max(0.05, ratio) }
}

/**
 * Where `spring` has taken a value from rest at 0 toward 1, `t` seconds after letting it go, and
 * how fast it moves then: the spring's step response, worked out rather than stepped, so a move
 * laid over another can be read at any moment.
 */
export function springStep({ omega, zeta }: Spring, t: number) {
  if (t <= 0) return { value: 0, velocity: 0 }
  if (zeta < 1 - 1e-6) {
    const damped = omega * Math.sqrt(1 - zeta * zeta)
    const decay = Math.exp(-zeta * omega * t)
    return {
      value: 1 - decay * (Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t)),
      velocity: ((decay * omega * omega) / damped) * Math.sin(damped * t),
    }
  }
  if (zeta <= 1 + 1e-6) {
    const decay = Math.exp(-omega * t)
    return { value: 1 - (1 + omega * t) * decay, velocity: omega * omega * t * decay }
  }
  const root = omega * Math.sqrt(zeta * zeta - 1)
  const [fast, slow] = [-zeta * omega - root, -zeta * omega + root]
  const [a, b] = [Math.exp(fast * t), Math.exp(slow * t)]
  return {
    value: 1 + (slow * a - fast * b) / (fast - slow),
    velocity: (fast * slow * (a - b)) / (fast - slow),
  }
}

/**
 * How long `spring` takes from rest to first reach `share` of its way, in seconds: found by
 * walking its step response a hundredth of a response at a time, then halving in on it.
 */
export function springReaches(spring: Spring, share: number) {
  const stride = (2 * Math.PI) / spring.omega / 100
  let before = 0
  let after = stride
  while (springStep(spring, after).value < share && after < 1e3 * stride) {
    before = after
    after += stride
  }
  for (let round = 0; round < 30; round++) {
    const middle = (before + after) / 2
    if (springStep(spring, middle).value < share) before = middle
    else after = middle
  }
  return after
}

/** Values moving on springs, with their speeds in units a second. */
export type SpringState = { values: number[]; velocities: number[] }

// Short enough for the stiffest spring a flight uses to integrate stably and smoothly.
const SUBSTEP = 1 / 240

/**
 * Moves each value toward its target on its own spring for `dt` seconds, keeping its speed, so a
 * new target turns a moving value around rather than restarting it. A value within its tolerance
 * of the target, and slower than ten tolerances a second, snaps onto it. Returns true once every
 * value has.
 */
export function stepSprings(
  state: SpringState,
  targets: readonly number[],
  springs: readonly Spring[],
  tolerances: readonly number[],
  dt: number,
): boolean {
  let settled = true
  for (const [index, target] of targets.entries()) {
    integrate(state, index, () => target, springs[index], dt)
    if (!snap(state, index, target, tolerances[index])) settled = false
  }
  return settled
}

/**
 * Moves value `index` of `state` toward its target on `spring` for `dt` seconds, the target
 * given at each moment as a function of the seconds since this call, so it can move.
 */
export function integrate(
  state: SpringState,
  index: number,
  target: (seconds: number) => number,
  spring: Spring,
  dt: number,
) {
  const { omega, zeta } = spring
  let value = state.values[index]
  let velocity = state.velocities[index]
  for (let done = 0; done < dt; done += SUBSTEP) {
    const h = Math.min(SUBSTEP, dt - done)
    velocity += (-omega * omega * (value - target(done + h)) - 2 * zeta * omega * velocity) * h
    value += velocity * h
  }
  state.values[index] = value
  state.velocities[index] = velocity
}

/**
 * Snaps value `index` of `state` onto `target` once it is within `tolerance` of it and slower
 * than ten tolerances a second. True if it has.
 */
export function snap(state: SpringState, index: number, target: number, tolerance: number) {
  const { values, velocities } = state
  if (
    Math.abs(values[index] - target) >= tolerance ||
    Math.abs(velocities[index]) >= tolerance * 10
  )
    return false
  values[index] = target
  velocities[index] = 0
  return true
}

/**
 * A spring from rest at 0 to 1 as a CSS transition: how long it takes to settle, and a `linear()`
 * easing sampled along it, overshoot included.
 */
export function cssSpring(config: TransitionConfig) {
  const spring = springOf(config)
  const frame = 1 / 120
  const state = { values: [0], velocities: [0] }
  const samples = [0]
  while (samples.length < 600 && !stepSprings(state, [1], [spring], [1e-3], frame))
    samples.push(state.values[0])
  samples.push(1)
  // About 40 stops follow the curve closely without a long string.
  const stride = Math.max(1, Math.round(samples.length / 40))
  const stops = samples.filter((_, index) => index % stride === 0 || index === samples.length - 1)
  return {
    duration: (samples.length - 1) * frame,
    easing: `linear(${stops.map((value) => Number(value.toFixed(4))).join(', ')})`,
  }
}

/** `property`'s entry in a CSS `transition` list, on a spring sampled by cssSpring. */
export const cssTransition = (
  property: string,
  { duration, easing }: { duration: number; easing: string },
) => `${property} ${duration}s ${easing}`
