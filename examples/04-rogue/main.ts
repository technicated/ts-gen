import { Gen } from '../../src'

// ----------  TYPES  ----------------------------------------------------------

interface CandidateConnection extends Connection {
  distance: number
}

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

// ----------  END CONSTANTS  --------------------------------------------------

// ----------  GEOMETRY  -------------------------------------------------------

function distanceSquared(a: Point, b: Point): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy
}

function roomCenter(index: number, room: Room): Point {
  const regionX = (index % REGION_COUNT) * REGION_SIZE.width
  const regionY = Math.floor(index / REGION_COUNT) * REGION_SIZE.height

  return {
    x: regionX + room.offset.x + Math.floor(room.size.width / 2),
    y: regionY + room.offset.y + Math.floor(room.size.height / 2),
  }
}

// ----------  END GEOMETRY  ---------------------------------------------------

// ----------  CONNECTIONS GENERATION  -----------------------------------------

function getCandidateConnections(
  rooms: Rooms,
  connected: Set<number>,
  tieBreakOrder: number[],
): CandidateConnection[] {
  const candidates: CandidateConnection[] = []

  const tieBreakRank = new Map(
    tieBreakOrder.map((index, rank) => [index, rank]),
  )

  for (const from of connected) {
    const sourceRoom = rooms[from]!

    for (let to = 0; to < rooms.length; to += 1) {
      if (connected.has(to)) continue

      const targetRoom = rooms[to]
      if (targetRoom === null) continue

      const distance = distanceSquared(
        roomCenter(from, sourceRoom),
        roomCenter(to, targetRoom),
      )

      candidates.push({ from, to, distance })
    }
  }

  return candidates.sort((a, b) => {
    return (a.distance - b.distance)
      || (tieBreakRank.get(a.to)! - tieBreakRank.get(b.to)!)
  })
}

function prim(rooms: Rooms, tieBreakOrder: number[]): Connection[] {
  const occupied = tieBreakOrder.filter(
    (index) => rooms[index] !== null,
  )

  if (occupied.length <= 1) return []

  const connected = new Set<number>([occupied[0]])
  const connections: Connection[] = []

  while (connected.size < occupied.length) {
    const candidates = getCandidateConnections(
      rooms,
      connected,
      tieBreakOrder,
    )

    const next = candidates[0]

    if (next === undefined) {
      throw new Error('Unable to connect all rooms')
    }

    connections.push({ from: next.from, to: next.to })
    connected.add(next.to)
  }

  return connections
}

// ----------  END CONNECTIONS GENERATION  -------------------------------------

// ----------  GEN  ------------------------------------------------------------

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

const dungeonGen = roomsGen.flatMap((rooms): Gen<Dungeon> => {
  const connections = Gen.always([0, 1, 2, 3, 4, 5, 6, 7, 8])
    .shuffled()
    .map((order) => prim(rooms, order))

  return connections.map((connections): Dungeon => ({
    rooms,
    connections,
    tunnels: [],
  }))
})

// ----------  END GEN  --------------------------------------------------------

const dungeon = dungeonGen.run()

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
}

const grid = Array.from(
  { length: SCREEN_HEIGHT },
  () => Array<string>(SCREEN_WIDTH).fill(' '),
)

drawRooms(dungeon, grid)
drawTunnels(dungeon, grid)

const term = document.querySelector<HTMLPreElement>('#term')!
term.textContent = grid.map((row) => row.join('')).join('\n')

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
