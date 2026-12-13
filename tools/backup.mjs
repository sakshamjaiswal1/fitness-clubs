import { snapshot, backup, tables } from './source.mjs'
const data = await snapshot()
console.log('Verified', backup(data))
for (const table of tables) console.log(table, data[table].length, Object.keys(data[table][0] ?? {}).join(','))
