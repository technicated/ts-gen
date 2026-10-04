export const stride = ({
  from: min,
  to: max,
  by: delta,
}: {
  from: number
  to: number
  by: number
}): number[] => {
  const result: number[] = []
  let n = min

  while (n < max) {
    result.push(n)
    n += delta
  }

  return result
}
