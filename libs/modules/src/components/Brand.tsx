import { site } from '@config/site'
import type { Website } from '@config/website'
export function Brand({ design }: { design: Website }) {
  return (
    <span className="club-brand">
      {design.showLogo && <img src={'/' + site.logo} alt="" />}
      <span>{site.shortName}</span>
    </span>
  )
}
