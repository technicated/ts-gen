import { Gen } from '../../src'

const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!

canvas.width = 600
canvas.height = 600
canvas.style.border = '2px solid black'

const context = canvas.getContext('2d')!

context.strokeStyle = 'red'

const coordGen = Gen.safeInteger({ min: 10, max: 590 })
const pointGen = Gen.zip(coordGen, coordGen).map(([x, y]) => ({ x, y }))
const points = pointGen.arrayOfLength(Gen.safeInteger({ min: 10, max: 20 })).run()

context.beginPath()
const first = points.shift()!
context.moveTo(first.x, first.y)
points.forEach((p) => context.lineTo(p.x, p.y))
context.closePath()
context.stroke()

// ----------------------------------------------------------------------------------------------------

context.clearRect(0, 0, 600, 600)

const svgGen: Gen<SVGSVGElement> = new Gen(() => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')

  svg.setAttribute(
    'viewBox',
    // `${canvasRect.minX} ${canvasRect.minY} ${canvasRect.width} ${canvasRect.height}`,
    '0 0 600 600',
  )

  svg.style.border = '1px solid red'
  svg.style.backgroundColor = 'black'
  svg.style.width = '600px'// `${canvasRect.width}px`
  svg.style.height = '600px'// `${canvasRect.height}px`

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', 'M 10 10 L 210 10 L 210 210 L 10 210 Z')
  path.setAttribute('stroke', 'red')
  path.setAttribute('fill', 'cyan')
  svg.append(path)

  return svg
})

const div = document.querySelector<HTMLCanvasElement>('#dov')!

const svg = svgGen.run()
div.appendChild(svg)
