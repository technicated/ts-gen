export function getCodePoint(value: string, name: string): number {
  if (!isCodePoint(value)) {
    throw new Error(`Invalid ${name}, must contain exactly one code point.`)
  }

  return value.codePointAt(0)!
}

export function isCodePoint(value: string): boolean {
  let found = false

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  for (const _ of value) {
    if (found) return false
    found = true
  }

  return found
}
