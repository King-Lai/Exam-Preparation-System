import { useState } from 'react'
import { ArrowRight, BookMarked, ChevronRight, NotebookPen, Search, Star } from 'lucide-react'
import { Activity as ChartIcon, CalendarDays, ClipboardCheck, Clock3, RotateCcw, Target } from 'lucide-react'
import {
  allBanks,
  getBank,
  isExam,
  keyOf,
  start,
  summary,
  timeLabel,
  today,
  type Activity,
  type Data,
  type Entry,
  type Round,
} from './model'
import { Empty, Segments, Select } from './ui'
import { AnswerGrid, Badge } from './answer'
import { isCorrect, selfCheck } from './bank'

export type Inspect = { bankId: string; entry: Entry }
type Sources = { d: Data; log: Activity }
type CollectionProps = Sources & {
  wrong: boolean
  open: (item: Inspect) => void
  begin: (newRound: Round) => void
  practice: () => void
}
export function Collection({ d, log, wrong, open, begin, practice }: CollectionProps) {
  const [tab, switchTab] = useState('收藏题目')
  const notes = !wrong && tab === '我的笔记'
  const title = wrong ? '错题本' : '我的收藏'
  const records = wrong
    ? log.wrong.map((a) => keyOf(a.bankId, a.index))
    : notes
      ? Object.keys(d.notes).reverse()
      : d.stars
  const banks = allBanks(d).filter((bank) => records.some((key) => key.startsWith(bank.id + ':')))
  const [chosen, choose] = useState('')
  const [filter, search] = useState('')
  const selected = banks.find((b) => b.id === chosen) ?? banks[0]
  const rows = selected
    ? records.flatMap((key) => {
        if (!key.startsWith(selected.id + ':')) return []
        const index = Number(key.split(':')[1])
        const q = selected.questions[index]
        if (
          ![q.text, q.topic, d.notes[key] || ''].some((s) =>
            s.toLowerCase().includes(filter.trim().toLowerCase()),
          )
        )
          return []
        const last = log.latest.get(key)
        return [
          {
            key,
            q,
            index,
            entry: {
              index,
              pick: last?.pick ?? '',
              rating: last?.rating,
              submittedAt: last?.at ?? null,
              marked: false,
            },
          },
        ]
      })
    : []
  return (
    <main className="page library">
      <div className="page-header">
        <h1>
          {title} <small>{records.length}</small>
        </h1>
        {rows.length > 0 && (
          <button
            className="primary"
            onClick={() =>
              begin(
                start(
                  selected.id,
                  wrong ? '错题重练' : '收藏练习',
                  rows.map((r) => r.index),
                ),
              )
            }
          >
            {wrong ? '错题重练' : '开始练习'} · {rows.length} 题<ArrowRight size={16} />
          </button>
        )}
      </div>
      {!wrong && (
        <Segments
          label="学习资料"
          choices={['收藏题目', '我的笔记']}
          selected={tab}
          change={(v) => {
            switchTab(v)
            search('')
          }}
        />
      )}
      {records.length > 0 && (
        <div className="filters">
          <Select label="筛选题库" options={banks} value={selected.id} change={choose} />
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              value={filter}
              onChange={(e) => search(e.target.value)}
              placeholder="搜索题干、知识点或笔记"
              aria-label="搜索"
            />
          </label>
        </div>
      )}
      {records.length === 0 ? (
        <Empty
          icon={wrong ? BookMarked : notes ? NotebookPen : Star}
          title={wrong ? '暂无待复习错题' : notes ? '还没有笔记' : '暂无收藏题目'}
          text={
            wrong
              ? '答错的题目会保留在这里，重练答对后自动移出。'
              : notes
                ? '答题时可以随手记下解题思路。'
                : '练习时收藏想再看一遍的题目。'
          }
          action={practice}
        />
      ) : rows.length === 0 ? (
        <Empty
          icon={Search}
          title="没有匹配的题目"
          text="试试其他关键词。"
          action={() => search('')}
          button="清空搜索"
        />
      ) : (
        <div className="list">
          {rows.map(({ key, q, entry }) => (
            <button className="row" key={key} onClick={() => open({ bankId: selected.id, entry })}>
              <div className="row-main">
                <Badge q={q} />
                <strong>{q.text}</strong>
                {d.notes[key] && (
                  <span className="note-excerpt">
                    <NotebookPen size={15} />
                    {d.notes[key]}
                  </span>
                )}
              </div>
              {wrong && <small className="red">答错 {log.misses.get(key)} 次</small>}
              <ChevronRight size={18} />
            </button>
          ))}
        </div>
      )}
    </main>
  )
}

const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
export function Records({
  d,
  log,
  view,
  practice,
}: { view: (r: Round) => void; practice: () => void } & Sources) {
  const [tab, filter] = useState('全部')
  const recent = Array.from({ length: 7 }, (_, i) => {
    const when = new Date()
    when.setDate(when.getDate() - 6 + i)
    return {
      label: i === 6 ? '今天' : when.getMonth() + 1 + '/' + when.getDate(),
      n: log.byDay.get(today(+when)) ?? 0,
    }
  })
  const highest = Math.max(1, ...recent.map((v) => v.n))
  const history = d.history.filter((r) => tab === '全部' || isExam(r) === (tab === '模拟考试'))
  const done = log.attempts.length
  return (
    <main className="page records">
      <div className="page-header">
        <h1>学习记录</h1>
      </div>
      <div className="stats">
        <div>
          <span>
            <ClipboardCheck size={18} />
            累计答题
          </span>
          <b>{done}</b>
        </div>
        <div>
          <span>
            <Target size={18} />
            答题正确率
          </span>
          <b>{done ? Math.round((log.right * 100) / done) + '%' : '--'}</b>
        </div>
        <div>
          <span>
            <CalendarDays size={18} />
            学习天数
          </span>
          <b>{log.byDay.size}</b>
        </div>
      </div>
      <section className="chart">
        <h2>
          <ChartIcon size={18} />近 7 天答题量
        </h2>
        <div className="bars">
          {recent.map((v) => (
            <div key={v.label}>
              <strong>{v.n}</strong>
              <i style={{ height: Math.max(2, Math.round((v.n / highest) * 70)) }} />
              <small>{v.label}</small>
            </div>
          ))}
        </div>
      </section>
      <div className="history-header">
        <h2>历史记录</h2>
        <Segments
          label="记录类型"
          choices={['全部', '日常练习', '模拟考试']}
          selected={tab}
          change={filter}
        />
      </div>
      {history.length === 0 ? (
        <Empty
          icon={CalendarDays}
          title="暂无已结束的记录"
          text="结束练习或交卷后可以回看每道题。"
          action={practice}
        />
      ) : (
        <div className="list history">
          {history.map((r) => {
            const bank = getBank(d, r.bankId)
            const s = summary(r, bank)
            return (
              <button className="row" key={r.id} onClick={() => view(r)}>
                <span className="history-row">
                  <strong>
                    {bank.name} · {r.mode}
                  </strong>
                  <small>
                    {dateFormat.format(r.finished!)}　已答 {s.answered} / {s.total}
                  </small>
                </span>
                <b>
                  {s.score}
                  {isExam(r) ? ' 分' : '%'}
                </b>
                <ChevronRight size={18} />
              </button>
            )
          })}
        </div>
      )}
    </main>
  )
}

type ReportProps = {
  r: Round
  d: Data
  startOver: (r: Round) => void
  inspect: (item: Inspect) => void
  back: () => void
  backLabel: string
}
export function Report({ r, d, startOver, inspect, back, backLabel }: ReportProps) {
  const bank = getBank(d, r.bankId)
  const s = summary(r, bank)
  const exam = isExam(r)
  const redo = r.entries.filter((e) => e.pick && !isCorrect(e, bank.questions[e.index])).map((e) => e.index)
  return (
    <main className="centered page report">
      <div className="page-header">
        <h1>{exam ? '考试报告' : '练习报告'}</h1>
        <button className="link" onClick={back}>
          {backLabel}
          <ArrowRight size={16} />
        </button>
      </div>
      <section className="report-body">
        <h2>
          {bank.name} · {r.mode}
        </h2>
        <span className="quiet">
          <Clock3 size={15} />
          {dateFormat.format(r.finished!)}　用时 {timeLabel(Math.floor(r.elapsed / 1000))}
        </span>
        {r.entries.some((e) => selfCheck(bank.questions[e.index])) && (
          <p className="quiet">主观题按自评计入统计，已掌握计正确，需复习计错误。</p>
        )}
        <div className="report-stats">
          <div>
            <b className="green">
              {s.score}
              {exam ? ' 分' : '%'}
            </b>
            <span>{exam ? '考试成绩' : '正确率'}</span>
          </div>
          <div>
            <b>{s.right}</b>
            <span>正确</span>
          </div>
          <div>
            <b className="red">{s.wrong}</b>
            <span>错误</span>
          </div>
          <div>
            <b>{s.blank}</b>
            <span>未答</span>
          </div>
        </div>
        <h3>逐题回顾</h3>
        <AnswerGrid
          r={r}
          bank={bank}
          jump={(i) => inspect({ bankId: r.bankId, entry: r.entries[i] })}
          highlight={false}
        />
        <div className="actions">
          <button
            className={redo.length ? 'secondary' : 'primary'}
            onClick={() =>
              startOver(
                start(
                  bank.id,
                  '重新练习',
                  r.entries.map((e) => e.index),
                ),
              )
            }
          >
            <RotateCcw size={17} />
            再练一次
          </button>
          {redo.length > 0 && (
            <button className="primary" onClick={() => startOver(start(bank.id, '错题重练', redo))}>
              重练错题
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </section>
    </main>
  )
}
