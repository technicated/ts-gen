import { RandomNumberGenerator } from '../random-number-generator.js'

function createState(seed: number): [number, number, number, number] {
  if (!Number.isSafeInteger(seed)) {
    throw new Error(`Invalid seed ${seed}, must be a safe integer.`)
  }

  let splitMixState = BigInt.asUintN(64, BigInt(seed))

  const nextSplitMix64 = (): bigint => {
    splitMixState = BigInt.asUintN(
      64,
      splitMixState + 0x9e3779b97f4a7c15n,
    )

    let z = splitMixState

    z = BigInt.asUintN(
      64,
      (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n,
    )

    z = BigInt.asUintN(
      64,
      (z ^ (z >> 27n)) * 0x94d049bb133111ebn,
    )

    return BigInt.asUintN(64, z ^ (z >> 31n))
  }

  const z0 = nextSplitMix64()
  const z1 = nextSplitMix64()

  return [Number(z0 & 0xffffffffn), (Number(z0 >> 32n)), (Number(z1 & 0xffffffffn)), (Number(z1 >> 32n))]
}

const rotl = (x: number, k: number): number => (x << k) | (x >>> (32 - k))

/**
 * Creates a {@link RandomNumberGenerator} using the xoshiro128++ algorithm.
 *
 * xoshiro128++ is a fast, non-cryptographic pseudorandom number generator with
 * a 128-bit internal state and 32-bit unsigned output.
 *
 * When no seed is provided, the generator is initialized using the default
 * seed `0`.
 *
 * @returns A pseudorandom number generator using xoshiro128++.
 */
export function xoshiro128(): RandomNumberGenerator

/**
 * Creates a {@link RandomNumberGenerator} using the xoshiro128++ algorithm,
 * initialized from the specified seed.
 *
 * The seed must be a JavaScript safe integer. Both positive and negative safe
 * integers are supported. The same seed always produces the same sequence of
 * values.
 *
 * @param seed The seed used to initialize the generator.
 *
 * @returns A deterministically seeded pseudorandom number generator using
 * xoshiro128++.
 *
 * @throws {Error} If seed is not a safe integer.
 */
export function xoshiro128(seed: number): RandomNumberGenerator

/**
 * Creates a {@link RandomNumberGenerator} using the xoshiro128++ algorithm,
 * initialized with the specified internal state.
 *
 * This overload is intended for advanced use cases such as reproducing or
 * restoring a generator state. The supplied state must contain four unsigned
 * 32-bit integers and must not consist entirely of zeroes.
 *
 * @param options The internal state with which to initialize the generator.
 * @param options.unsafeState The four 32-bit words comprising the generator's internal state.
 *
 * @returns A pseudorandom number generator initialized with the specified
 * state.
 *
 * @throws {Error} If the supplied state is invalid.
 */
export function xoshiro128({ unsafeState }: { unsafeState: [number, number, number, number] }): RandomNumberGenerator

export function xoshiro128(
  ...args: [] | [seed: number] | [{ unsafeState: [number, number, number, number] }]
): RandomNumberGenerator {
  let [s0, s1, s2, s3] = (typeof args[0] === 'object')
    ? args[0].unsafeState
    : createState(args[0] ?? 0)

  if (s0 === 0 && s1 === 0 && s2 === 0 && s3 === 0) {
    throw new Error('Invalid Xoshiro state [0, 0, 0, 0].')
  }

  return new RandomNumberGenerator(() => {
    const result = rotl(s0 + s3, 7) + s0

    const t = s1 << 9

    s2 ^= s0
    s3 ^= s1
    s1 ^= s2
    s0 ^= s3

    s2 ^= t

    s3 = rotl(s3, 11)

    return result >>> 0
  })
}
