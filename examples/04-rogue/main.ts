import { Gen, RandomNumberGenerator } from '../../src'
import { defaultRng, math, xoshiro128 } from '../../src/lib/rngs'

// https://www.maizure.org/projects/decoded-rogue/index.html

// ----------  TYPES  ----------------------------------------------------------

interface Connection {
  from: number
  to: number
}

interface Dungeon {
  connections: Connection[]
  regions: Regions
  tunnels: Tunnel[]
}

interface Junction {
  offset: Offset
}

interface Offset {
  dx: number
  dy: number
}

interface Point {
  x: number
  y: number
}

type Region = Room | Junction

type Regions = [
  Region, Region, Region,
  Region, Region, Region,
  Region, Region, Region,
  Region, Region, Region,
]

interface Room {
  offset: Offset
  size: Size
}

interface Size {
  width: number
  height: number
}

interface Tunnel {
  points: Point[]
}

// ----------  END TYPES  ------------------------------------------------------

// ----------  CONSTANTS  ------------------------------------------------------

const SCREEN_WIDTH = 80
const SCREEN_HEIGHT = 24

const REGION_COUNT = 3

const REGION_SIZE: Size = {
  width: Math.floor(SCREEN_WIDTH / REGION_COUNT),
  height: Math.floor(SCREEN_HEIGHT / REGION_COUNT),
}

const MIN_ROOM_SIZE: Size = {
  width: 4,
  height: 4,
}

const MAX_ROOM_SIZE: Size = {
  width: REGION_SIZE.width - 2,
  height: REGION_SIZE.height - 2,
}

const EDGES = [
  [{ from: 0, to: 1 }, { from: 0, to: 3 }],
  [{ from: 1, to: 0 }, { from: 1, to: 2 }, { from: 1, to: 4 }],
  [{ from: 2, to: 1 }, { from: 2, to: 5 }],
  [{ from: 3, to: 0 }, { from: 3, to: 4 }, { from: 3, to: 6 }],
  [{ from: 4, to: 1 }, { from: 4, to: 3 }, { from: 4, to: 5 }, { from: 4, to: 7 }],
  [{ from: 5, to: 2 }, { from: 5, to: 4 }, { from: 5, to: 8 }],
  [{ from: 6, to: 3 }, { from: 6, to: 7 }],
  [{ from: 7, to: 4 }, { from: 7, to: 6 }, { from: 7, to: 8 }],
  [{ from: 8, to: 5 }, { from: 8, to: 7 }],
]

// ----------  END CONSTANTS  --------------------------------------------------

// ----------  HELPERS  --------------------------------------------------------

function isRoom(region: Region): region is Room {
  return 'size' in region
}

function tellRegionIdx(x: number, y: number): number | undefined {
  if (x < 0) return undefined
  if (x >= REGION_SIZE.width * 3) return undefined

  if (y < 0) return undefined
  if (y >= REGION_SIZE.height * 3) return undefined

  const mul = Math.floor(y / REGION_SIZE.height)
  return 3 * mul + Math.floor(x / REGION_SIZE.width)
}

// ----------  END HELPERS  ----------------------------------------------------

// ----------  GEN  ------------------------------------------------------------

const connectionsGen = Gen.zip(
  Gen.safeInteger({ min: 0, max: 8 }),
  Gen.bool,
).flatMap(([first, addLoop]) => {
  const step = (
    visited: ReadonlySet<number>,
    frontier: ReadonlySet<Connection>,
    connections: readonly Connection[],
  ): Gen<Connection[]> => {
    if (frontier.size === 0) {
      if (!addLoop) {
        return Gen.always([...connections])
      }

      // 1. Collect all valid edges from visited nodes that aren't already used
      const unusedEdges = [...visited].flatMap((node) =>
        EDGES[node].filter((candidate) =>
          !connections.some((c) =>
            (c.from === candidate.from && c.to === candidate.to)
            || (c.from === candidate.to && c.to === candidate.from), // Handle undirected duplicates
          ),
        ),
      )

      // 2. If there are no unused edges left (e.g., graph is already a tree), return as-is
      if (unusedEdges.length === 0) {
        return Gen.always([...connections])
      }

      // 3. Pick one redundant edge and append it
      return Gen.elementOf(unusedEdges)
        .compactMap((e) => e)
        .map((extraEdge) => [...connections, extraEdge])
    }

    return Gen.elementOf(frontier).compactMap((e) => e).flatMap((edge) => {
      // Remove the picked edge immutably
      const nextFrontier = new Set(frontier)
      nextFrontier.delete(edge)

      // If already visited, recurse with the updated frontier
      if (visited.has(edge.to)) {
        return step(visited, nextFrontier, connections)
      }

      // Otherwise, record the edge, mark visited, and add new edges to frontier
      const nextVisited = new Set(visited).add(edge.to)
      EDGES[edge.to].forEach((e) => nextFrontier.add(e))

      return step(nextVisited, nextFrontier, [...connections, edge])
    })
  }

  return step(new Set([first]), new Set(EDGES[first]), [])
})

const goneRoomsGen = Gen.zip(
  Gen.always([0, 1, 2, 3, 4, 5, 6, 7, 8]).shuffled(),
  Gen.safeInteger({ min: 0, max: 3 }),
).map(([indices, len]) => indices.slice(0, len))

const roomGen: Gen<Room> = Gen.zip(
  Gen.safeInteger({ min: MIN_ROOM_SIZE.width, max: MAX_ROOM_SIZE.width }),
  Gen.safeInteger({ min: MIN_ROOM_SIZE.height, max: MAX_ROOM_SIZE.height }),
).flatMap(([width, height]): Gen<Room> => {
  return Gen.zip(
    Gen.safeInteger({ min: 1, max: REGION_SIZE.width - width - 1 }),
    Gen.safeInteger({ min: 1, max: REGION_SIZE.height - height - 1 }),
  ).map(([dx, dy]) => ({ offset: { dx, dy }, size: { width, height } }))
})

const junctionGen: Gen<Junction> = Gen.zip(
  Gen.safeInteger({ min: 1, max: REGION_SIZE.width - 2 }),
  Gen.safeInteger({ min: 1, max: REGION_SIZE.height - 2 }),
).map(([dx, dy]) => ({ offset: { dx, dy } }))

const regionsGen: Gen<Regions> = Gen.zip(
  roomGen.arrayOfLength(Gen.always(9)),
  junctionGen.arrayOfLength(Gen.always(9)),
  goneRoomsGen,
).map(([rooms, junctions, goneRooms]) => {
  return rooms.map((room, idx) => goneRooms.includes(idx) ? junctions[idx] : room) as Regions
})

function tunnelGen(regions: Regions, connection: Connection): Gen<Tunnel> {
  return new Gen((rng): Tunnel => {
    const from = Math.min(connection.from, connection.to)
    const to = Math.max(connection.from, connection.to)

    const fromRow = Math.floor(from / 3)
    const toRow = Math.floor(to / 3)

    const fromCol = from % 3
    const toCol = to % 3

    const isSameRow = fromRow === toRow
    const isSameCol = fromCol === toCol

    const fromMinX = fromCol * REGION_SIZE.width + regions[from].offset.dx
    const fromMaxX = fromMinX + (isRoom(regions[from]) ? regions[from].size.width : 1) - 1
    const fromMinY = fromRow * REGION_SIZE.height + regions[from].offset.dy
    const fromMaxY = fromMinY + (isRoom(regions[from]) ? regions[from].size.height : 1) - 1

    const toMinX = toCol * REGION_SIZE.width + regions[to].offset.dx
    const toMaxX = toMinX + (isRoom(regions[to]) ? regions[to].size.width : 1) - 1
    const toMinY = toRow * REGION_SIZE.height + regions[to].offset.dy
    const toMaxY = toMinY + (isRoom(regions[to]) ? regions[to].size.height : 1) - 1

    const points: Point[] = []

    if (isSameRow) {
      const midX = Gen.safeInteger({
        min: fromMaxX + 1,
        max: toMinX - 1,
      }).run(rng)

      const startY = (fromMinY === fromMaxY)
        ? Gen.always(fromMinY).run()
        : Gen.safeInteger({ min: fromMinY + 1, max: fromMaxY - 1 }).run(rng)

      const endY = (toMinY === toMaxY)
        ? Gen.always(toMinY).run()
        : Gen.safeInteger({ min: toMinY + 1, max: toMaxY - 1 }).run(rng)

      const minY = Math.min(startY, endY)
      const maxY = Math.max(startY, endY)

      for (let x = fromMaxX; x <= midX; x += 1) {
        points.push({ x, y: startY })
      }

      for (let y = minY; y <= maxY; y += 1) {
        points.push({ x: midX, y })
      }

      for (let x = midX; x <= toMinX; x += 1) {
        points.push({ x, y: endY })
      }
    } else if (isSameCol) {
      const midY = Gen.safeInteger({
        min: fromMaxY + 1,
        max: toMinY - 1,
      }).run(rng)

      const startX = (fromMinX === fromMaxX)
        ? Gen.always(fromMinX).run()
        : Gen.safeInteger({ min: fromMinX + 1, max: fromMaxX - 1 }).run(rng)

      const endX = (toMinX === toMaxX)
        ? Gen.always(toMinX).run()
        : Gen.safeInteger({ min: toMinX + 1, max: toMaxX - 1 }).run(rng)

      const minX = Math.min(startX, endX)
      const maxX = Math.max(startX, endX)

      for (let y = fromMaxY; y <= midY; y += 1) {
        points.push({ x: startX, y })
      }

      for (let x = minX; x <= maxX; x += 1) {
        points.push({ x, y: midY })
      }

      for (let y = midY; y <= toMinY; y += 1) {
        points.push({ x: endX, y })
      }
    } else {
      throw new Error('not possible')
    }

    return { points }
  })
}

const dungeonGen = Gen.zip(regionsGen, connectionsGen).flatMap(([regions, connections]) => {
  return Gen.zip(...connections.map((conn) => tunnelGen(regions, conn))).map((tunnels): Dungeon => {
    return { regions, connections, tunnels }
  })
})
/* .map(([regions, connections]): Dungeon => {
  return {
    regions,
    connections,
    tunnels: [],
  }
}) */

// ----------  END GEN  --------------------------------------------------------

// ----------  DRAW HELPERS  ---------------------------------------------------

function debugRegions(str: string): string {
  return str.split('\n').map((line, idx) => {
    if (idx < REGION_SIZE.height) {
      return `<span style="background-color: red">${line.slice(0, REGION_SIZE.width)}</span>`
        + `<span style="background-color: purple">${line.slice(REGION_SIZE.width, REGION_SIZE.width * 2)}</span>`
        + `<span style="background-color: red">${line.slice(REGION_SIZE.width * 2, REGION_SIZE.width * 3)}</span>`
    } else if (idx < REGION_SIZE.height * 2) {
      return `<span style="background-color: purple">${line.slice(0, REGION_SIZE.width)}</span>`
        + `<span style="background-color: red">${line.slice(REGION_SIZE.width, REGION_SIZE.width * 2)}</span>`
        + `<span style="background-color: purple">${line.slice(REGION_SIZE.width * 2, REGION_SIZE.width * 3)}</span>`
    } else if (idx < REGION_SIZE.height * 3) {
      return `<span style="background-color: red">${line.slice(0, REGION_SIZE.width)}</span>`
        + `<span style="background-color: purple">${line.slice(REGION_SIZE.width, REGION_SIZE.width * 2)}</span>`
        + `<span style="background-color: red">${line.slice(REGION_SIZE.width * 2, REGION_SIZE.width * 3)}</span>`
    } else {
      return line
    }
  }).join('\n')
}

void (debugRegions)

function drawRooms(dungeon: Dungeon, grid: HTMLSpanElement[][]): void {
  dungeon.regions.forEach((region, index) => {
    const regionX = (index % 3) * REGION_SIZE.width
    const regionY = Math.floor(index / 3) * REGION_SIZE.height

    if (isRoom(region)) {
      const { offset, size } = region

      const left = regionX + offset.dx
      const top = regionY + offset.dy
      const right = left + size.width - 1
      const bottom = top + size.height - 1

      for (let y = top; y <= bottom; y += 1) {
        for (let x = left; x <= right; x += 1) {
          if (
            x < 0 || x >= SCREEN_WIDTH
            || y < 0 || y >= SCREEN_HEIGHT
          ) {
            continue
          }

          if (y === top || y === bottom) {
            grid[y][x].textContent = '-'
          } else if (x === left || x === right) {
            grid[y][x].textContent = '|'
          } else {
            grid[y][x].textContent = '.'
          }
        }
      }
    } else {
      const el = grid[regionY + region.offset.dy][regionX + region.offset.dx]
      el.dataset.anchor = ''
      el.textContent = 'x'
    }
  })
}

function drawTunnels(dungeon: Dungeon, grid: HTMLSpanElement[][]): void {
  let tunnelIdx = 0

  for (const tunnel of dungeon.tunnels) {
    for (const point of tunnel.points) {
      const el = grid[point.y][point.x]
      el.dataset.tunnel = `${tunnelIdx}`
      el.textContent = '#'
    }

    const from = tunnel.points[0]
    const fromRowMul = Math.floor(from.y / REGION_SIZE.height)
    const fromRegion = 3 * fromRowMul + Math.floor(from.x / REGION_SIZE.width)
    if (isRoom(dungeon.regions[fromRegion])) {
      grid[from.y][from.x].textContent = '+'
    }

    const to = tunnel.points.at(-1)!
    const toRowMul = Math.floor(to.y / REGION_SIZE.height)
    const toRegion = 3 * toRowMul + Math.floor(to.x / REGION_SIZE.width)
    if (isRoom(dungeon.regions[toRegion])) {
      grid[to.y][to.x].textContent = '+'
    }

    tunnelIdx += 1
  }
}

// ----------  END DRAW HELPERS  -----------------------------------------------

let xoshiroSeed = 0
let debugRegionsOn = false
let debugTunnelsOn = false

const debugColors = [
  'gold',
  'coral',
  'teal',
  'dodgerblue',
  'limegreen',
  'turquoise',
  'goldenrod',
  'seagreen',
  'steelblue',
]

let lastGrid: HTMLSpanElement[][] = []
const term = document.querySelector<HTMLPreElement>('#term')!
const lastRunType = document.querySelector('#last-run-type')!

function draw(rng: RandomNumberGenerator): void {
  const dungeon = dungeonGen.run(rng)
  console.log({ dungeon })

  const grid = Array.from({ length: SCREEN_HEIGHT }, (...[, y]) =>
    Array.from({ length: SCREEN_WIDTH }, (...[, x]) => {
      const el = document.createElement('span')
      el.textContent = ' '

      const regionIdx = tellRegionIdx(x, y)
      if (regionIdx !== undefined) el.dataset.region = `${regionIdx}`

      return el
    }),
  )

  drawRooms(dungeon, grid)
  drawTunnels(dungeon, grid)

  lastGrid = grid

  if (rng === defaultRng) {
    lastRunType.textContent = 'crypto'
  } else if (rng === math) {
    lastRunType.textContent = 'math'
  } else {
    lastRunType.textContent = `xoshiro (seed: ${xoshiroSeed})`
  }
}

function render(): void {
  term.innerHTML = ''

  for (const line of lastGrid) {
    for (const span of line) {
      if (debugRegionsOn) {
        const n = parseInt(span.dataset.region!) % 2
        span.style.background = isNaN(n) ? '' : (n % 2 === 0 ? 'darkred' : 'indigo')
      } else {
        span.style.background = ''
      }

      if (debugTunnelsOn) {
        const t = parseInt(span.dataset.tunnel!)
        const color = debugColors[t]

        if (color) {
          span.style.color = color
        } else {
          span.style.color = ''
        }

        if (span.dataset.anchor === '') {
          span.style.background = 'white'
          span.style.color = 'black'
          span.textContent = 'x'
        }
      } else {
        span.style.color = ''

        if (span.dataset.anchor === '') {
          span.textContent = '#'
        }
      }

      term.appendChild(span)
    }

    term.append('\n')
  }
}

draw(defaultRng)
render()

document.querySelector<HTMLButtonElement>('#run-btn')!.addEventListener('click', () => {
  const rng = document.querySelector<HTMLInputElement>('input[name="rng"]:checked')?.value

  if (rng === 'crypto') {
    draw(defaultRng)
  } else if (rng === 'math') {
    draw(math)
  } else if (rng === 'xoshiro') {
    draw(xoshiro128(xoshiroSeed))
  } else {
    alert(`Invalid rng selected: '${rng}'`)
  }

  render()
})

const seedInput = document.querySelector<HTMLInputElement>('#xoshiro-seed-inp')!

seedInput.addEventListener('change', function () {
  const newValue = parseInt(this.value)
  if (Number.isSafeInteger(newValue)) xoshiroSeed = newValue
})

document.querySelectorAll<HTMLInputElement>('input[name="rng"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    seedInput.disabled = radio.value !== 'xoshiro'
  })
})

document.querySelector<HTMLInputElement>('#debug-regions')!.addEventListener('change', function () {
  debugRegionsOn = this.checked
  render()
})

document.querySelector<HTMLInputElement>('#debug-tunnels')!.addEventListener('change', function () {
  debugTunnelsOn = this.checked
  render()
})

/**
 *    0        1         2         3         4         5         6         7         8
 *    12345678901234567890123456789012345678901234567890123456789012345678901234567890
 * 01 --------------------------                          --------------------------
 * 02 -------------------------- ------------------------ --------------------------
 * 03 -------------------------- |......................| --------------------------
 * 04 -------------------------- |......................| --------------------------
 * 05 -------------------------- |......................| --------------------------
 * 06 -------------------------- |......................| --------------------------
 * 07 -------------------------- ------------------------ --------------------------
 * 08 --------------------------                          --------------------------
 * 09 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 10 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 11 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 12 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 13 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 14 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 15 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 16 ||||||||||||||||||||||||||--------------------------||||||||||||||||||||||||||
 * 17 --------------------------||||||||||||||||||||||||||--------------------------
 * 18 --------------------------||||||||||||||||||||||||||--------------------------
 * 19 --------------------------||||||||||||||||||||||||||--------------------------
 * 20 --------------------------||||||||||||||||||||||||||--------------------------
 * 21 --------------------------||||||||||||||||||||||||||--------------------------
 * 22 --------------------------||||||||||||||||||||||||||--------------------------
 * 23 --------------------------||||||||||||||||||||||||||--------------------------
 * 24 --------------------------||||||||||||||||||||||||||--------------------------
 */
