import { RandomNumberGenerator } from '../random-number-generator.js'

/**
 * Creates a new {@link RandomNumberGenerator} using the Web Crypto API.
 * Random values are generated in batches of {@link bufferSize} values.
 *
 * param bufferSize The number of random values to generate in each batch.
 *
 * @returns A {@link RandomNumberGenerator} backed by the Web Crypto API.
 */
export function crypto(bufferSize: number = 2048): RandomNumberGenerator {
  if (!Number.isSafeInteger(bufferSize) || (bufferSize <= 0)) {
    throw new Error(`Invalid buffer size ${bufferSize}, must be a positive integer.`)
  }

  const values = new Uint32Array(bufferSize)
  let index = 0

  return new RandomNumberGenerator(() => {
    if (index === 0) globalThis.crypto.getRandomValues(values)
    const result = values[index]
    index = (index + 1) % bufferSize
    return result
  })
}
