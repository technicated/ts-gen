import { Gen } from '../../src'

// ----------  TYPES  ----------------------------------------------------------

interface Connection {
  from: number
  to: number
}

interface Dungeon {
  connections: Connection[]
  rooms: Rooms
  tunnels: Tunnel[]
}

interface Offset {
  x: number
  y: number
}

interface Point {
  x: number
  y: number
}

interface Room {
  offset: Offset
  size: Size
}

type Rooms = [
  Room | null, Room | null, Room | null,
  Room | null, Room | null, Room | null,
  Room | null, Room | null, Room | null,
]

interface Size {
  width: number
  height: number
}

interface Tunnel extends Connection {
  points: Point[]
}

// ----------  END TYPES  ------------------------------------------------------

// ----------  CONSTANTS  ------------------------------------------------------

const SCREEN_WIDTH = 80
const SCREEN_HEIGHT = 24

const REGION_COUNT = 3
const ROOM_COUNT = REGION_COUNT ** 2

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

function connectionsGenVisit(
  visited: Set<number>,
  frontier: Array<{ from: number, to: number }>,
  connections: Connection[],
): Gen<Connection[]> {
  if (frontier.length === 0) {
    return Gen.always(connections)
  }

  return Gen.elementOf(frontier).compactMap((edge) => edge).flatMap((edge) => {
    const nextFrontier = [...frontier]
    nextFrontier.splice(nextFrontier.indexOf(edge), 1)

    if (visited.has(edge.to)) {
      return connectionsGenVisit(visited, nextFrontier, connections)
    }

    return connectionsGenVisit(
      new Set([...visited, edge.to]),
      [...nextFrontier, ...EDGES[edge.to]],
      [...connections, edge],
    )
  })
}

// ----------  END HELPERS  ----------------------------------------------------

// ----------  GEN  ------------------------------------------------------------

const connectionsGen = Gen.safeInteger({ min: 0, max: 8 }).flatMap((first) => {
  return connectionsGenVisit(
    new Set([first]),
    [...EDGES[first]],
    [],
  )
})

const leftOutRoomsGen = Gen.zip(
  Gen.always([0, 1, 2, 3, 4, 5, 6, 7, 8]).shuffled(),
  Gen.safeInteger({ min: 0, max: 4 }),
).map(([indices, len]) => indices.slice(0, len))

const roomGen = Gen.zip(
  Gen.safeInteger({ min: MIN_ROOM_SIZE.width, max: MAX_ROOM_SIZE.width }),
  Gen.safeInteger({ min: MIN_ROOM_SIZE.height, max: MAX_ROOM_SIZE.height }),
).flatMap(([width, height]): Gen<Room> => {
  return Gen.zip(
    Gen.safeInteger({ min: 1, max: REGION_SIZE.width - width - 1 }),
    Gen.safeInteger({ min: 1, max: REGION_SIZE.height - height - 1 }),
  ).map(([x, y]) => ({ offset: { x, y }, size: { width, height } }))
})

const roomsGen: Gen<Rooms> = Gen.zip(
  roomGen.arrayOfLength(Gen.always(ROOM_COUNT)),
  leftOutRoomsGen,
).map(([rooms, leftOutRooms]) => {
  return rooms.map((room, idx) => leftOutRooms.includes(idx) ? null : room) as Rooms
})

function makeTunnel(rooms: Rooms, connection: Connection): Tunnel {
  const points: Point[] = []

  const from = Math.min(connection.from, connection.to)
  const to = Math.max(connection.from, connection.to)

  const fromRoom = rooms[from]!
  const toRoom = rooms[to]!

  const fromRow = Math.floor(from / 3)
  const toRow = Math.floor(to / 3)

  const fromCol = from % 3
  const toCol = to % 3

  const isSameRow = fromRow === toRow
  const isSameCol = fromCol === toCol

  if (isSameRow) {
    const x1 = (from % 3) * REGION_SIZE.width
      + fromRoom.offset.x
      + fromRoom.size.width
      - 1

    const y1 = Math.floor(from / 3) * REGION_SIZE.height
      + fromRoom.offset.y
      + Math.floor(Math.random() * (fromRoom.size.height - 2))
      + 1

    const x2 = (to % 3) * REGION_SIZE.width
      + toRoom.offset.x

    const y2 = Math.floor(to / 3) * REGION_SIZE.height
      + toRoom.offset.y
      + Math.floor(Math.random() * (toRoom.size.height - 2))
      + 1

    const midX = Gen.safeInteger({ min: x1 + 1, max: x2 - 1 }).run()
    const minY = Math.min(y1, y2)
    const maxY = Math.max(y1, y2)

    for (let x = x1; x < midX; x += 1) {
      points.push({ x, y: y1 })
    }

    for (let y = minY; y <= maxY; y += 1) {
      points.push({ x: midX, y })
    }

    for (let x = midX + 1; x <= x2; x += 1) {
      points.push({ x, y: y2 })
    }
  } else if (isSameCol) {
    const x1 = (from % 3) * REGION_SIZE.width
      + fromRoom.offset.x
      + Math.floor(Math.random() * (fromRoom.size.width - 2))
      + 1

    const y1 = Math.floor(from / 3) * REGION_SIZE.height
      + fromRoom.offset.y
      + fromRoom.size.height
      - 1

    const x2 = (to % 3) * REGION_SIZE.width
      + toRoom.offset.x
      + Math.floor(Math.random() * (toRoom.size.width - 2))
      + 1

    const y2 = Math.floor(to / 3) * REGION_SIZE.height
      + toRoom.offset.y

    const midY = Gen.safeInteger({ min: y1 + 1, max: y2 - 1 }).run()
    const minX = Math.min(x1, x2)
    const maxX = Math.max(x1, x2)

    for (let y = y1; y < midY; y += 1) {
      points.push({ x: x1, y })
    }

    for (let x = minX; x <= maxX; x += 1) {
      points.push({ x, y: midY })
    }

    for (let y = midY + 1; y <= y2; y += 1) {
      points.push({ x: x2, y })
    }
  } else {
    // todo
    console.log({ from, to })
  }

  return { ...connection, points }
}

/* function my_conn(): Connection[] {
  const visited = new Set<number>()

  const first = Gen.safeInteger({ min: 0, max: 8 }).run()
  visited.add(first)

  const frontier = [...EDGES[first]]
  const connections: Connection[] = []

  while (frontier.length > 0) {
    const edge = Gen.elementOf(frontier).run()!

    if (visited.has(edge.to)) {
      frontier.splice(frontier.indexOf(edge), 1)
    } else {
      connections.push(edge)
      visited.add(edge.to)
      frontier.push(...EDGES[edge.to])
    }
  }

  return connections
} */

const dungeonGen = Gen.zip(roomsGen, connectionsGen).map(([rooms, connections]): Dungeon => {
  /* const connections = Gen.always([0, 1, 2, 3, 4, 5, 6, 7, 8])
    .shuffled()
    .map((order) => prim(rooms, order)) */

  return {
    rooms,
    connections,
    tunnels: connections.map((conn) => makeTunnel(rooms, conn)),
  }
})

// ----------  END GEN  --------------------------------------------------------

// ----------  HELPERS  --------------------------------------------------------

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

// ----------  END HELPERS  ----------------------------------------------------

const dungeon = dungeonGen.run()
console.log({ dungeon })

function drawRooms(dungeon: Dungeon, grid: string[][]): void {
  dungeon.rooms.forEach((room, i) => {
    if (room === null) return

    const regionX = (i % 3) * REGION_SIZE.width
    const regionY = Math.floor(i / 3) * REGION_SIZE.height

    const { offset, size } = room

    const left = regionX + offset.x
    const top = regionY + offset.y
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
  })
}

function drawTunnels(dungeon: Dungeon, grid: string[][]): void {
  // todo
  void (dungeon)
  void (grid)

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
term.innerHTML = grid.map((row) => row.join('')).join('\n')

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
