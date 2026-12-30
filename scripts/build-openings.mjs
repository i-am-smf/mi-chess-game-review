// Rebuilds lib/openings-data.json from the public-domain (CC0) opening list at
// https://github.com/lichess-org/chess-openings. Needs Node 22.18 or newer.
//
//   node scripts/build-openings.mjs <folder holding a.tsv … e.tsv>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Chess } from 'chess.js'

import { positionKey } from '../lib/position-key.ts'

const folder = process.argv[2]
if (!folder) throw new Error('Pass the folder that holds a.tsv … e.tsv.')

const names = {}
const known = new Set()

for (const file of ['a', 'b', 'c', 'd', 'e']) {
  const rows = readFileSync(join(folder, `${file}.tsv`), 'utf8').trim().split('\n').slice(1)
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t')
    const chess = new Chess()
    for (const token of pgn.split(/\s+/)) {
      if (/^\d+\.+$/.test(token)) continue
      chess.move(token)
      known.add(positionKey(chess.fen()))
    }
    names[positionKey(chess.fen())] = `${eco}|${name}`
  }
}

const unnamed = [...known].filter((key) => !(key in names)).sort()
const sorted = Object.fromEntries(Object.entries(names).sort(([a], [b]) => (a < b ? -1 : 1)))
writeFileSync(new URL('../lib/openings-data.json', import.meta.url), `${JSON.stringify({ names: sorted, unnamed })}\n`)
console.log(`${Object.keys(names).length} named positions, ${unnamed.length} more on the way to them.`)
