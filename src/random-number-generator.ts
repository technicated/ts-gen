/**
 * A random number generator that produces uniformly distributed 32-bit
 * unsigned integers.
 *
 * Implementations must return values in the range `0` to `0xFFFFFFFF`
 * (inclusive).
 */
export class RandomNumberGenerator {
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
   * Creates a new {@link RandomNumberGenerator}.
   *
   * @param next A function that must return the next random value as a 32-bit
   * unsigned integer (`0` to `0xFFFFFFFF`, inclusive) each time it is called.
   */
  constructor(public readonly next: () => number) {}
}
