import { Gen } from '../../src'
import { Rect } from '../helpers/rect'

const canvasRect = new Rect(0, 0, 600, 600)
const mainArea = canvasRect.insetBy(130, 100)
const numLines = 80
const numSegments = 80

const svgGen: Gen<SVGSVGElement> = new Gen(() => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')

  svg.setAttribute(
    'viewBox',
    `${canvasRect.minX} ${canvasRect.minY} ${canvasRect.width} ${canvasRect.height}`,
  )

  svg.style.border = '1px solid red'
  svg.style.backgroundColor = 'black'
  svg.style.width = `${canvasRect.width}px`
  svg.style.height = `${canvasRect.height}px`

  const path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path1.setAttribute('d', 'M 10 10 L 210 10 L 210 210 L 10 210 Z')
  path1.setAttribute('stroke', 'red')
  path1.setAttribute('fill', 'cyan')
  svg.append(path1)

  const path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path2.setAttribute('d', 'M 80 80 L 280 80 L 280 280 L 80 280 Z')
  path2.setAttribute('stroke', 'red')
  path2.setAttribute('fill', 'green')
  svg.append(path2)

  return svg
})

const div = document.querySelector<HTMLCanvasElement>('#container')!

const svg = svgGen.run()
div.appendChild(svg)
