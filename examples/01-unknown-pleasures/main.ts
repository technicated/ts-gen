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

// Use your library here.
console.log(Gen)
