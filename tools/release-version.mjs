import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

function git(...args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch {
    return ''
  }
}

export function parseTag(tag) {
  const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag.trim())
  if (!m) return null
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]) }
}

export function bumpVersion(current, commits) {
  let level = 0 // 0=none, 1=patch, 2=minor, 3=major
  for (const c of commits) {
    const subject = c.subject || ''
    const body = c.body || ''
    if (/BREAKING CHANGE/i.test(body) || /^[a-z]+(?:\([^)]*\))?!:/.test(subject)) {
      level = Math.max(level, 3)
    } else if (/^feat(?:\([^)]*\))?:/.test(subject)) {
      level = Math.max(level, 2)
    } else if (/^(?:fix|perf|refactor|security|chore|docs)(?:\([^)]*\))?:/.test(subject) || subject.length > 0) {
      level = Math.max(level, 1)
    }
  }
  if (level === 0) return null
  if (level === 3) return { major: current.major + 1, minor: 0, patch: 0 }
  if (level === 2) return { major: current.major, minor: current.minor + 1, patch: 0 }
  return { major: current.major, minor: current.minor, patch: current.patch + 1 }
}

export function formatChangelog(tag, commits) {
  const groups = {
    breaking: [],
    features: [],
    fixes: [],
    other: [],
  }
  for (const c of commits) {
    const line = `- ${c.subject} (\`${c.hash}\`)`
    if (/BREAKING CHANGE/i.test(c.body || '') || /^[a-z]+(?:\([^)]*\))?!:/.test(c.subject)) {
      groups.breaking.push(line)
    } else if (/^feat(?:\([^)]*\))?:/.test(c.subject)) {
      groups.features.push(line)
    } else if (/^(?:fix|perf|security)(?:\([^)]*\))?:/.test(c.subject)) {
      groups.fixes.push(line)
    } else {
      groups.other.push(line)
    }
  }
  const sections = [`## ${tag}`]
  if (groups.breaking.length) sections.push('### Breaking Changes\n' + groups.breaking.join('\n'))
  if (groups.features.length) sections.push('### Features\n' + groups.features.join('\n'))
  if (groups.fixes.length) sections.push('### Fixes & Performance\n' + groups.fixes.join('\n'))
  if (groups.other.length) sections.push('### Maintenance\n' + groups.other.join('\n'))
  return sections.join('\n\n') + '\n'
}

function getLatestSemverTag() {
  const tags = git('tag', '--list', 'v*', '--sort=-v:refname')
    .split('\n')
    .map((t) => t.trim())
    .filter((t) => parseTag(t))
  return tags[0] || ''
}

function getCommitsSince(tag) {
  const range = tag ? `${tag}..HEAD` : 'HEAD'
  const raw = git('log', range, '--format=%h%x1f%s%x1f%b%x1e')
  if (!raw) return []
  return raw
    .split('\x1e')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [hash, subject = '', body = ''] = chunk.split('\x1f')
      return { hash: hash.trim(), subject: subject.trim(), body: body.trim() }
    })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const printTag = args.includes('--print-tag')
  const changelogIdx = args.indexOf('--changelog')
  const changelogPath = changelogIdx >= 0 ? args[changelogIdx + 1] : null

  const latestTag = getLatestSemverTag()
  const base = parseTag(latestTag) ?? { major: 0, minor: 1, patch: 0 }
  const commits = getCommitsSince(latestTag)
  const next = bumpVersion(base, commits)

  if (!next) {
    console.log('No releasable commits since', latestTag || 'initial commit')
    process.exit(0)
  }

  const nextTag = `v${next.major}.${next.minor}.${next.patch}`
  const notes = formatChangelog(nextTag, commits)

  if (changelogPath) {
    writeFileSync(changelogPath, notes, 'utf8')
  }

  if (printTag) {
    process.stdout.write(nextTag)
    process.exit(0)
  }

  console.log(`Previous tag: ${latestTag || '(none — starting from v0.1.0)'}`)
  console.log(`Next tag:     ${nextTag} (${commits.length} commit${commits.length === 1 ? '' : 's'})`)
  console.log('\n' + notes)

  if (!dryRun && args.includes('--create-tag')) {
    execFileSync('git', ['tag', '-a', nextTag, '-m', `Release ${nextTag}`], { stdio: 'inherit' })
    console.log(`Created annotated tag ${nextTag} (no version commit written to branch)`)
  }
}
