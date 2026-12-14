import { z } from 'zod'
import {
  bankSchema,
  letters,
  parseJson,
  isCorrect,
  selfCheck,
  isTyped,
  type Bank,
  type Question,
} from './bank'
import { courses } from './gd'
import { builtins } from './questions'

export const modes = [
  '顺序练习',
  '随机练习',
  '错题重练',
  '收藏练习',
  '重新练习',
  '模拟考试',
  '历年考题',
  '到期复习',
  '今日练习',
  '题册选练',
] as const
export type Mode = (typeof modes)[number]
const timestamp = z.number().int().min(0).max(8640000000000000)
const entry = z.object({
  index: z.number().int().min(0),
  pick: z.string().max(6000),
  rating: z.boolean().optional(),
  revealed: z.boolean().optional(),
  submittedAt: timestamp.nullable(),
  marked: z.boolean(),
})
const round = z.object({
  id: z.string().uuid(),
  bankId: z.string(),
  mode: z.enum(modes),
  filter: z.object({ topic: z.string().max(60), type: z.string().max(10) }).optional(),
  entries: z.array(entry).min(1).max(2000),
  current: z.number().int().nonnegative(),
  started: timestamp,
  duration: z
    .number()
    .int()
    .min(0)
    .max(180 * 60000),
  elapsed: timestamp,
  finished: timestamp.nullable(),
})
const dataSchema = z.object({
  version: z.literal(1),
  banks: z.array(bankSchema),
  practice: round,
  exam: round.nullable(),
  history: z.array(round),
  stars: z.array(z.string()),
  notes: z.record(z.string(), z.string().max(5000)),
  goal: z.number().int().min(1).max(500),
  large: z.boolean(),
  nickname: z.string().trim().min(1).max(16),
})

export type Entry = z.infer<typeof entry>
export type Round = z.infer<typeof round>
export type Data = z.infer<typeof dataSchema>
export const keyOf = (bankId: string, index: number) => bankId + ':' + index
export const allBanks = (d: Data) => [...courses, ...builtins, ...d.banks]
export const studyBanks = (d: Data) => [
  ...courses,
  ...d.banks,
  ...(builtins.some((b) => d.practice.bankId === b.id || d.history.some((r) => r.bankId === b.id))
    ? builtins
    : []),
]
export const getBank = (d: Data, id: string) => allBanks(d).find((b) => b.id === id)!
export const isExam = (r: Round) => r.mode === '模拟考试'
export const deadline = (r: Round) => r.started + r.duration
export const timeLeft = (r: Round, now: number) =>
  Math.max(0, Math.ceil((deadline(r) - Math.max(now, r.started)) / 1000))
export const today = (ms: number) => {
  const d = new Date(ms)
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-')
}
export function timeLabel(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    (seconds >= 3600 ? pad(Math.floor(seconds / 3600)) + ':' : '') +
    pad(Math.floor(seconds / 60) % 60) +
    ':' +
    pad(seconds % 60)
  )
}

export function pool(bank: Bank, topic = '', type = '') {
  return bank.questions.flatMap((q, i) =>
    (!topic || q.topic === topic) && (!type || q.type === type) ? [i] : [],
  )
}

export function continuation(bank: Bank, r: Round) {
  const topic = r.filter?.topic ?? ''
  const type = r.filter?.type ?? ''
  const eligible = pool(bank, topic, type)
  const last = r.entries[r.entries.length - 1].index
  const first = r.entries[0].index
  const position =
    r.finished === null ? eligible.indexOf(first) : (eligible.indexOf(last) + 1) % eligible.length
  return { topic, type, position: Math.max(0, position), count: r.entries.length }
}

export function draw(indices: number[], count: number, shuffle: boolean) {
  const copy = [...new Set(indices)]
  if (!Number.isInteger(count) || count < 1 || count > copy.length) throw new Error('题量超出可用范围')
  if (shuffle) {
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const tmp = copy[i]
      copy[i] = copy[j]
      copy[j] = tmp
    }
  }
  return copy.slice(0, count)
}

export function start(bankId: string, mode: Mode, order: number[], minutes = 0, now = Date.now()): Round {
  return {
    id: crypto.randomUUID(),
    bankId,
    mode,
    entries: order.map((index) => ({ index, pick: '', submittedAt: null, marked: false })),
    current: 0,
    started: now,
    duration: minutes * 60000,
    elapsed: 0,
    finished: null,
  }
}

export function freshData(bank = builtins[0]): Data {
  return {
    version: 1,
    banks: [],
    practice: start(bank.id, '顺序练习', pool(bank).slice(0, 20)),
    exam: null,
    history: [],
    stars: [],
    notes: {},
    goal: 20,
    large: false,
    nickname: '学习者',
  }
}

export function pick(q: Question, previous: string, letter: string) {
  if (isTyped(q)) return previous
  if (letter.length !== 1 || !letters.slice(0, q.options.length).includes(letter)) return previous
  if (q.type !== '多选题') return previous === letter ? '' : letter
  return previous.includes(letter) ? previous.replace(letter, '') : [...previous, letter].sort().join('')
}
export function editCurrent(r: Round, update: (entry: Entry) => Entry): Round {
  if (r.finished !== null) return r
  return {
    ...r,
    entries: r.entries.map((item, i) => (i === r.current && item.submittedAt === null ? update(item) : item)),
  }
}
export function submitPractice(r: Round, at = Date.now()) {
  if (isExam(r) || !r.entries[r.current].pick.trim()) return r
  return editCurrent(r, (item) => ({ ...item, submittedAt: at }))
}

export type Status = 'right' | 'wrong' | 'blank' | 'draft' | 'done'
export function statusOf(item: Entry, q: Question, exam: boolean): Status {
  if (item.submittedAt !== null) return isCorrect(item, q) ? 'right' : 'wrong'
  return item.pick.trim() ? (exam ? 'done' : 'draft') : 'blank'
}

export function summary(r: Round, bank: Bank) {
  let right = 0,
    wrong = 0
  for (const item of r.entries) {
    const status = statusOf(item, bank.questions[item.index], isExam(r))
    if (status === 'right') right++
    if (status === 'wrong') wrong++
  }
  const total = r.entries.length,
    answered = right + wrong
  const basis = isExam(r) ? total : answered
  return {
    right,
    wrong,
    answered,
    total,
    blank: total - answered,
    score: basis ? Math.round((100 * right) / basis) : 0,
  }
}

export function finishRound(r: Round, now = Date.now()): Round {
  if (r.finished !== null) return r
  const exam = isExam(r)
  const finished = exam ? Math.min(now, deadline(r)) : now
  return {
    ...r,
    finished,
    elapsed: exam ? Math.max(0, finished - r.started) : r.elapsed,
    entries: r.entries.map((e) =>
      exam
        ? { ...e, pick: e.pick.trim(), submittedAt: e.pick.trim() ? finished : null }
        : e.submittedAt === null
          ? { ...e, pick: '', revealed: undefined }
          : e,
    ),
  }
}

export function handIn(d: Data, now = Date.now()): Data {
  if (!d.exam) return d
  return { ...d, exam: null, history: [finishRound(d.exam, now), ...d.history] }
}

export function replacePractice(d: Data, next: Round, now = Date.now()): Data {
  if (d.exam) return d
  const record = d.practice.finished === null && d.practice.entries.some((e) => e.submittedAt !== null)
  return { ...d, practice: next, history: record ? [finishRound(d.practice, now), ...d.history] : d.history }
}

export function closePractice(d: Data, now = Date.now()): Data {
  if (d.exam || d.practice.finished !== null || !d.practice.entries.some((e) => e.submittedAt !== null))
    return d
  const completed = finishRound(d.practice, now)
  return { ...d, practice: completed, history: [completed, ...d.history] }
}

export interface Attempt {
  rating?: boolean
  bankId: string
  index: number
  at: number
  correct: boolean
  pick: string
}
export function activity(d: Data) {
  const banks = new Map(allBanks(d).map((b) => [b.id, b]))
  const records = d.practice.finished === null ? [d.practice, ...d.history] : d.history
  const attempts: Attempt[] = []
  const byDay = new Map<string, number>()
  const latest = new Map<string, Attempt>()
  const misses = new Map<string, number>()
  let right = 0
  for (const r of records) {
    const bank = banks.get(r.bankId)!
    for (const item of r.entries) {
      if (item.submittedAt === null) continue
      const at = item.submittedAt
      const correct = isCorrect(item, bank.questions[item.index])
      const key = keyOf(r.bankId, item.index)
      const event = { bankId: r.bankId, index: item.index, at, correct, pick: item.pick, rating: item.rating }
      attempts.push(event)
      const date = today(at)
      byDay.set(date, (byDay.get(date) ?? 0) + 1)
      if (correct) right++
      else misses.set(key, (misses.get(key) ?? 0) + 1)
      if (!latest.has(key) || latest.get(key)!.at < at) latest.set(key, event)
    }
  }
  const wrong = [...latest.values()].filter((event) => !event.correct).sort((a, b) => b.at - a.at)
  return { attempts, right, wrong, latest, byDay, misses }
}
export type Activity = ReturnType<typeof activity>

function validateRound(r: Round, bank: Bank | undefined) {
  if (
    !bank ||
    r.current >= r.entries.length ||
    new Set(r.entries.map((e) => e.index)).size !== r.entries.length
  )
    return false
  if (r.filter) {
    const allowed = new Set(pool(bank, r.filter.topic, r.filter.type))
    if (r.entries.some((item) => !allowed.has(item.index))) return false
  }
  if (isExam(r) ? r.duration < 60000 : r.duration !== 0) return false
  if (r.finished !== null && r.finished < r.started) return false
  return r.entries.every((e) => {
    const q = bank.questions[e.index]
    if (!q) return false
    if (!isTyped(q)) {
      if (!/^[A-H]*$/.test(e.pick) || e.pick !== [...new Set(e.pick)].sort().join('')) return false
      if (q.type !== '多选题' && e.pick.length > 1) return false
      if ([...e.pick].some((l) => letters.indexOf(l) >= q.options.length)) return false
    }
    if (selfCheck(q)) {
      if (isExam(r) || (e.submittedAt !== null) !== (e.rating !== undefined)) return false
    } else if (e.rating !== undefined || e.revealed) return false
    if (
      e.submittedAt !== null &&
      (!e.pick || e.submittedAt < r.started || (r.finished !== null && e.submittedAt > r.finished))
    )
      return false
    if (r.finished !== null && e.pick && e.submittedAt === null) return false
    return !(isExam(r) && r.finished === null && e.submittedAt !== null)
  })
}

export function restore(text: string): Data {
  const check = dataSchema.safeParse(parseJson(text))
  if (!check.success) throw new Error('备份格式不匹配，请选择“知练”导出的完整备份。')
  const d = check.data
  const banks = allBanks(d)
  const dictionary = new Map(banks.map((b) => [b.id, b]))
  const keys = new Set(banks.flatMap((b) => b.questions.map((_, i) => keyOf(b.id, i))))
  const history = new Set(d.history.map((r) => r.id))
  if (
    dictionary.size !== banks.length ||
    new Set(banks.map((b) => b.name)).size !== banks.length ||
    d.stars.some((k) => !keys.has(k)) ||
    Object.keys(d.notes).some((k) => !keys.has(k)) ||
    isExam(d.practice) ||
    history.size !== d.history.length ||
    d.history.some((r) => r.finished === null) ||
    (d.practice.finished !== null) !== history.has(d.practice.id) ||
    (d.exam &&
      (!isExam(d.exam) ||
        d.exam.finished !== null ||
        history.has(d.exam.id) ||
        d.exam.id === d.practice.id)) ||
    ![d.practice, ...d.history, ...(d.exam ? [d.exam] : [])].every((r) =>
      validateRound(r, dictionary.get(r.bankId)),
    )
  ) {
    throw new Error('备份中有找不到的题目或异常的答题记录，现有数据已保留。')
  }
  return d
}
