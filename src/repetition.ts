import { keyOf, today, type Activity } from './model'
import type { Bank } from './bank'

function plusDays(stamp: number, days: number) {
  const date = new Date(stamp)
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.getTime()
}

// Multiple attempts on the same date count as one review. A miss resets the interval.
export function schedule(bank: Bank, log: Activity, now: number) {
  const visits = new Map<number, { last: number; streak: number }>()
  const attempts = log.attempts.filter((e) => e.bankId === bank.id).sort((a, b) => a.at - b.at)
  for (const event of attempts) {
    const before = visits.get(event.index)
    const sameDay = before && today(before.last) === today(event.at)
    const streak = !event.correct ? 0 : sameDay ? before.streak : (before?.streak ?? 0) + 1
    visits.set(event.index, { streak, last: event.at })
  }
  const due: { index: number; at: number }[] = []
  const fresh: number[] = []
  const pending: number[] = []
  const intervals = [1, 3, 7, 14, 30]
  let next = Infinity
  bank.questions.forEach((_, index) => {
    const record = visits.get(index)
    if (!record) {
      fresh.push(index)
      return
    }
    const at = plusDays(record.last, intervals[Math.min(record.streak, intervals.length - 1)])
    if (at <= now) due.push({ index, at })
    else next = Math.min(next, at)
    if (!log.latest.get(keyOf(bank.id, index))?.correct) pending.push(index)
  })
  const ready = due.sort((a, b) => a.at - b.at).map((e) => e.index)
  const planned = [...ready, ...fresh].slice(0, 10)
  return { ready, fresh, pending, planned, next, completed: visits.size }
}
