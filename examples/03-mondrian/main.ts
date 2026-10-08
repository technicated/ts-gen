import { Gen, RandomNumberGenerator } from '../../src'
import { defaultRng } from '../../src/lib/rngs'
import { Path, Rect } from '../helpers'

const canvasRect = new Rect(0, 0, 600, 600)

const pathGen = Gen.zip(
  Gen.safeInteger({ min: 100, max: 500 }),
  Gen.safeInteger({ min: 100, max: 500 }),
  Gen.safeInteger({ min: 100, max: 500 }),
  Gen.safeInteger({ min: 100, max: 500 }),
).map(([x1, y1, x2, y2]) => {
  const path = new Path()
  path.moveTo(x1, y1)
  path.lineTo(x2, y2)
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

const pathsGen: Gen<Array<SVGPathElement>> = pathGen.arrayOfLength(Gen.always(1000))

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

  paths.forEach((path, idx) => {
    svg.append(path)
  })

  return svg
})

const div = document.querySelector<HTMLCanvasElement>('#container')!

function draw(rng: RandomNumberGenerator): void {
  const svg = svgGen.run(rng)

  for (const child of div.children) {
    div.removeChild(child)
  }

  div.appendChild(svg)
}

draw(defaultRng)
