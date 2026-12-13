export function AccountStatus({ login, active }: { login: string; active: boolean }) {
  return (
    <span className="mr-auto">
      {login} · {active ? 'Active' : 'Disabled'}
    </span>
  )
}
