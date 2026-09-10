import { RandomNumberGenerator } from './random-number-generator'

/**
 * A computation that produces a value of type {@link T} using a
 * {@link RandomNumberGenerator}.
 *
 * A `Gen` can be executed with a specific random number generator, which is
 * useful when deterministic or otherwise controlled randomness is required.
 * When no generator is provided, {@link RandomNumberGenerator.default} is
 * used.
 *
 * @typeParam T The type of value produced by the computation.
 */
export class Gen<T> {
  /**
   * A generator of random boolean values.
   *
   * The generated value is `true` or `false` with equal probability.
   */
  static readonly bool = new Gen((rng) => rng.next() % 2 === 0)

  /**
   * Creates a new {@link Gen}.
   *
   * @param runFn The computation to execute. The provided
   * {@link RandomNumberGenerator} should be used as the source of randomness
   * for the generated value.
   */
  constructor(private readonly runFn: (rng: RandomNumberGenerator) => T) {}

  /**
   * Executes the computation using {@link RandomNumberGenerator.default} as
   * the source of randomness.
   *
   * @returns The value produced by the computation.
   */
  run(): T

  /**
   * Executes the computation using the specified
   * {@link RandomNumberGenerator}.
   *
   * @param rng The random number generator to use as the source of randomness.
   *
   * @returns The value produced by the computation.
   */
  run(rng: RandomNumberGenerator): T

  run(rng?: RandomNumberGenerator): T {
    return this.runFn(rng ?? RandomNumberGenerator.default)
  }
}
