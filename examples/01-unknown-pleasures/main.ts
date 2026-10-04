import { Gen } from '../../src'
import { Rect } from '../helpers/rect'

const canvasRect = new Rect(0, 0, 600, 600)
const mainArea = canvasRect.insetBy(130, 100)
const numLines = 80
const numSegments = 80

const pathGen: Gen<SVGPathElement> = Gen.zip(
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
})

const pathsGen: Gen<Array<SVGPathElement>> = pathGen.arrayOfLength(Gen.safeInteger({ min: 5, max: 20 }))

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
