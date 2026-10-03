export function getCodePoint(value: string, name: string): number {
  let result: number | null = null

  for (const c of value) {
    if (result !== null) {
      // more than 1 code point, reset `result` and `break` to trigger the error
      result = null
      break
    }

    result = c.codePointAt(0)!
  }

  if (result === null) {
    throw new Error(`Invalid ${name}, must contain exactly one code point.`)
  }

  return result
}
