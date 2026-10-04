import { Gen } from '../../src'
import { Rect, Path, stride } from '../helpers'

const canvasRect = new Rect(0, 0, 600, 600)
const mainArea = canvasRect.insetBy(130, 100)
const numLines = 80
const numSegments = 80

/* const pathGen: Gen<SVGPathElement> = Gen.zip(
  Gen.safeInteger({ min: 100, max: 500 }),
  Gen.safeInteger({ min: 100, max: 500 }),
  Gen.safeInteger({ min: 100, max: 500 }),
  Gen.safeInteger({ min: 100, max: 500 }),
).map(([x1, y1, x2, y2]) => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', `M ${x1} ${y1} L ${x2} ${y2}`)
  path.setAttribute('stroke', 'red')
  path.setAttribute('fill', 'cyan')
  return path
}) */

const f = (x: number): number => {
  if (x <= 0) return 0
  return Math.exp(-1 / x)
}

const g = (x: number): number => {
  return f(x) / (f(x) + f(1 - x))
}

const bump = (
  amplitude: number,
  center: number,
  plateauSize: number,
  curveSize: number,
): ((x: number) => number) => {
  return (x) => {
    const ps = plateauSize / 2
    const cs = curveSize / 2
    const size = ps + cs
    const _x = x - center
    return amplitude * (1 - g((_x * _x - ps * ps) / (size * size - ps * ps)))
  }
}

const noisyBump = (
  amplitude: number,
  center: number,
  plateauSize: number,
  curveSize: number,
): ((x: number) => Gen<number>) => {
  const curve = bump(amplitude, center, plateauSize, curveSize)

  return (x) => {
    const y = curve(x)
    return Gen.safeInteger({ min: 0, max: 3 }).map((n) => -n * (y / amplitude + 0.5) + y)
  }
}

const curveGen = Gen.zip(
  Gen.safeInteger({ min: -30, max: -1 }),
  Gen.safeInteger({ min: -60, max: 60 }).map((n) => n + canvasRect.width / 2),
  Gen.safeInteger({ min: 0, max: 60 }),
  Gen.safeInteger({ min: 10, max: 60 }),
).map(([a, b, c, d]) => noisyBump(a, b, c, d))

function pathGen(min: number, max: number, baseline: number): Gen<SVGPathElement> {
  return new Gen((rng) => {
    const bumps = curveGen.arrayOfLength(Gen.safeInteger({ min: 1, max: 4 })).run(rng)

    const path = new Path()
    path.moveTo(min, baseline)

    stride({ from: min, to: max, by: mainArea.width / numSegments }).forEach((x) => {
      const ys = bumps.map((bump) => bump(x).run(rng))
      const average = ys.reduce((a, b) => a + b, 0) / ys.length
      path.lineTo(x, baseline + average)
    })

    return path
  }).map((path) => {
    const svgPath: SVGPathElement = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'path',
    )

    svgPath.setAttribute('d', path.toSvgPathDrawAttr())
    svgPath.setAttribute('stroke', 'white')
    svgPath.setAttribute('fill', 'black')
    return svgPath
  })
}

const pathsGen: Gen<Array<SVGPathElement>> = Gen.sequence(
  stride({
    from: mainArea.minY,
    to: mainArea.maxY,
    by: mainArea.height / numLines,
  }).map((y) => pathGen(mainArea.minX, mainArea.maxX, y)),
)

const svgGen: Gen<SVGSVGElement> = pathsGen.map((paths) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')

  svg.setAttribute(
    'viewBox',
    `${canvasRect.minX} ${canvasRect.minY} ${canvasRect.width} ${canvasRect.height}`,
  )

  svg.style.border = '1px solid red'
  svg.style.backgroundColor = 'black'
  svg.style.width = `${canvasRect.width}px`
  svg.style.height = `${canvasRect.height}px`

  for (const path of paths) {
    svg.append(path)
  }

  return svg
})

const div = document.querySelector<HTMLCanvasElement>('#container')!

const svg = svgGen.run()
div.appendChild(svg)
