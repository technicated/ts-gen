import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const example = process.argv[2]

if (!example) {
  console.error('Usage: npm run examples -- <number>')
  process.exit(1)
}

const exampleDirectory = resolve(
  fileURLToPath(new URL('./examples', import.meta.url)),
  example.padStart(2, '0'),
)

if (!existsSync(exampleDirectory)) {
  console.error(`Example not found: ${exampleDirectory}`)
  process.exit(1)
}

const server = await createServer({
  root: exampleDirectory,
  server: {
    open: true,
  },
})

await server.listen()

server.printUrls()

const shutdown = async () => {
  await server.close()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
