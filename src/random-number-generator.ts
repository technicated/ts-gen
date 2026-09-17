/**
 * A random number generator that produces uniformly distributed 32-bit
 * unsigned integers.
 *
 * Implementations must return values in the range `0` to `0xFFFFFFFF`
 * (inclusive).
 */
export class RandomNumberGenerator {
  /**
   * The default, cryptographically secure {@link RandomNumberGenerator}.
   */
  static readonly default = RandomNumberGenerator.crypto()

  /**
   * A {@link RandomNumberGenerator} which uses {@link Math.random()} as its
   * source of randomness.
   *
   * This is not suitable for security-sensitive use because
   * {@link Math.random()} is not a cryptographically secure source of
   * randomness.
   */
  static readonly math = new RandomNumberGenerator(() => (Math.random() * 2 ** 32) >>> 0)

  /**
   * Creates a new {@link RandomNumberGenerator} using the Web Crypto API.
   * Random values are generated in batches of {@link bufferSize} values.
   *
   * @param bufferSize The number of random values to generate in each batch.
   *
   * @returns A {@link RandomNumberGenerator} backed by the Web Crypto API.
   */
  static crypto(bufferSize: number = 2048): RandomNumberGenerator {
    if (!Number.isSafeInteger(bufferSize) || (bufferSize <= 0)) {
      throw new Error(`Invalid buffer size ${bufferSize}, must be a positive integer.`)
    }

    const values = new Uint32Array(bufferSize)
    let index = 0

    return new RandomNumberGenerator(() => {
      if (index === 0) crypto.getRandomValues(values)
      const result = values[index]
      index = (index + 1) % bufferSize
      return result
    })
  }

  static xoshiro128(): RandomNumberGenerator
  static xoshiro128(seed: number): RandomNumberGenerator
  static xoshiro128(unsafeState: [number, number, number, number]): RandomNumberGenerator

  static xoshiro128(
    ...args: [seed: number] | [unsafeState: [number, number, number, number]]
  ): RandomNumberGenerator {
    let [s0, s1, s2, s3] = (() => {
      if (Array.isArray(args[0])) {
        return args[0]
      } else {
        const seed = args[0]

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
    })()

    const rotl = (x: number, k: number): number => (x << k) | (x >>> (32 - k))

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

  /**
   * Creates a new {@link RandomNumberGenerator}.
   *
   * @param next A function that must return the next random value as a 32-bit
   * unsigned integer (`0` to `0xFFFFFFFF`, inclusive) each time it is called.
   */
  constructor(public readonly next: () => number) {}
}
