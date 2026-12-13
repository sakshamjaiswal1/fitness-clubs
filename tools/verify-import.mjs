import { snapshot } from './source.mjs'
import { admin } from './target.mjs'

const original = await snapshot()
const { data: org, error } = await admin.from('organizations').select('id').eq('slug', 'all-fitness').single()
if (error) throw Error('Cannot read destination')
for (const [table, records] of Object.entries(original)) {
  const rows = []
  do {
    const { data, error } = await admin
      .from(table)
      .select('*')
      .eq('organization_id', org.id)
      .order(table === 'settings' ? 'organization_id' : 'id')
      .range(rows.length, rows.length + 499)
    if (error) throw Error('Cannot read ' + table)
    rows.push(...data)
    if (!data.length) break
  } while (rows.length < records.length)
  if (
    rows.length !== records.length ||
    records.some((record, i) =>
      Object.entries(record).some(
        ([key, val]) =>
          !(table === 'settings' && key === 'id') &&
          (key.endsWith('_at') && val ? Date.parse(rows[i][key]) !== Date.parse(val) : rows[i][key] !== val),
      ),
    )
  )
    throw Error('Reconciliation mismatch in ' + table)
  console.log(table, rows.length, 'verified')
}
