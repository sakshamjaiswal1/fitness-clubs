export const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export function minutes(text: string) {
  const [h, m] = text.split(':').map(Number)
  return h * 60 + m
}
export function timeLabel(mins: number) {
  const h = Math.floor(mins / 60)
  return (h % 12 || 12) + ':' + String(mins % 60).padStart(2, '0') + (h >= 12 ? ' PM' : ' AM')
}
export function range(text: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(text)) return null
  const [start, end] = text.split('-').map(minutes)
  return end > start ? { start, end } : null
}
export function clubTime(week: string[], now: Date) {
  const parts = clock.formatToParts(now)
  const value = (key: string) => parts.find((part) => part.type === key)!.value
  const day = days.indexOf(value('weekday'))
  const minute = Number(value('hour')) * 60 + Number(value('minute'))
  const today = range(week[day])
  const open = !!today && minute >= today.start && minute < today.end
  let next = ''
  if (open) next = 'Closes at ' + timeLabel(today!.end)
  else
    for (let offset = 0; offset <= 7; offset++) {
      const index = (day + offset) % 7,
        slot = range(week[index])
      if (!slot || (!offset && slot.start <= minute)) continue
      next =
        'Opens ' + (offset === 0 ? '' : offset === 1 ? 'tomorrow ' : days[index] + ' ') + 'at ' + timeLabel(slot.start)
      break
    }
  return { day, minute, open, next }
}
