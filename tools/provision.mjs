import { emails } from './logins.mjs'
import { admin } from './target.mjs'
import { randomBytes } from 'node:crypto'

const action = process.argv[2]
if (!['reserve', 'bind'].includes(action)) throw Error('Use reserve or bind')
const checked = async (request) => {
  const { data, error } = await request
  if (error) throw Error('Provisioning failed: ' + (error.code ?? error.status))
  return data
}
const users = []
for (let page = 1; ; page++) {
  const batch = await checked(admin.auth.admin.listUsers({ page, perPage: 100 }))
  users.push(...batch.users)
  if (batch.users.length < 100) break
}
for (const [slug, prefix] of [
  ['all-fitness', 'AF'],
  ['tejaswini', 'TF'],
]) {
  for (const role of ['owner', 'staff']) {
    const login = prefix + '-' + role.toUpperCase() + '-001'

    const email = emails[login]
    let user = users.find((u) => u.email === email)
    if (!user && action === 'reserve') {
      user = (
        await checked(
          admin.auth.admin.createUser({
            email,
            password: randomBytes(48).toString('hex').slice(0, 64),
            email_confirm: true,
            app_metadata: { club_login: login },
          }),
        )
      ).user
    }
    if (user?.app_metadata?.club_login !== login) throw Error('Missing or conflicting identity ' + login)
    if (action === 'reserve') {
      console.log(login, 'reserved')
      continue
    }
    const org = await checked(admin.from('organizations').select('id').eq('slug', slug).eq('prefix', prefix).single())
    const branch = await checked(
      admin.from('branches').select('id').eq('organization_id', org.id).eq('name', 'Main').single(),
    )
    const old = await checked(admin.from('organization_users').select('*').eq('user_id', user.id).maybeSingle())
    if (old && (old.role !== role || old.organization_id !== org.id || old.login_id !== email))
      throw Error('Membership conflict')
    if (!old)
      await checked(
        admin.from('organization_users').insert({ user_id: user.id, organization_id: org.id, role, login_id: email }),
      )
    await checked(
      admin
        .from('branch_users')
        .upsert({ user_id: user.id, organization_id: org.id, branch_id: branch.id }, { ignoreDuplicates: true }),
    )
    if (!old) await checked(admin.from('organization_users').update({ active: true }).eq('user_id', user.id))
    console.log(login, old ? 'already bound, unchanged' : 'bound')
  }
}
