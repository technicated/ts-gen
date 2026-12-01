import { Gen } from '../../src'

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

// ----------  END HELPERS  ----------------------------------------------------

// ----------  GEN  ------------------------------------------------------------

const connectionsGen = Gen.safeInteger({ min: 0, max: 8 }).flatMap((first) => {
  const step = (
    visited: ReadonlySet<number>,
    frontier: ReadonlySet<Connection>,
    connections: readonly Connection[],
  ): Gen<Connection[]> => {
    if (frontier.size === 0) {
      return Gen.always([...connections])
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

const dungeonGen = Gen.zip(regionsGen, connectionsGen).map(([regions, connections]): Dungeon => {
  return {
    regions,
    connections,
    tunnels: [],
  }
})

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

// ----------  END DRAW HELPERS  -----------------------------------------------

const dungeon = dungeonGen.run()
console.log({ dungeon })

function drawRooms(dungeon: Dungeon, grid: string[][]): void {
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
            grid[y][x] = '-'
          } else if (x === left || x === right) {
            grid[y][x] = '|'
          } else {
            grid[y][x] = '.'
          }
        }
      }
    } else {
      grid[regionY + region.offset.dy][regionX + region.offset.dx] = 'x'
    }
  })
}

function drawTunnels(dungeon: Dungeon, grid: string[][]): void {
  for (const tunnel of dungeon.tunnels) {
    for (const point of tunnel.points) {
      grid[point.y][point.x] = '#'
    }
    // todo remove if
    if (tunnel.points.length) {
      const first = tunnel.points[0]
      const last = tunnel.points.at(-1)!
      grid[first.y][first.x] = '+'
      grid[last.y][last.x] = '+'
    }
  }
}

const grid = Array.from(
  { length: SCREEN_HEIGHT },
  () => Array<string>(SCREEN_WIDTH).fill(' '),
)

drawRooms(dungeon, grid)
drawTunnels(dungeon, grid)

const term = document.querySelector<HTMLPreElement>('#term')!
term.innerHTML = debugRegions(grid.map((row) => row.join('')).join('\n'))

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
