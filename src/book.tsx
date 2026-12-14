import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CircleCheck,
  ExternalLink,
  FileText,
  History,
  LibraryBig,
  ListRestart,
  Play,
  Search,
  XCircle,
} from 'lucide-react'
import { courses } from './gd'
import { sources, meta, yearOf, policies, extraSources, rangeForDay } from './gd/source'
import { type Activity, keyOf, type Round, start, draw } from './model'
import { selfCheck } from './bank'
import { CalendarDays, ChevronRight } from 'lucide-react'
import { schedule } from './repetition'
import { Segments, Select } from './ui'

type Props = { log: Activity; initial: string; begin: (r: Round) => void; now: number }
const tabs = ['全部题目', '历年考题', '原创专项', '到期复习']
const all = courses.flatMap((b) => b.questions)
const totalPast = all.filter((q) => q.source).length
function TwoWeeks({ log, begin, now }: Omit<Props, 'initial'>) {
  const days = Array.from({ length: 14 }, (_, i) => i + 1)
  const [day, setDay] = useState(
    () =>
      days.find(
        (d) =>
          d > 12 ||
          courses.some((b) =>
            rangeForDay(b.questions.length, d).some((i) => !log.latest.has(keyOf(b.id, i))),
          ),
      ) ?? 1,
  )
  return (
    <details className="fortnight">
      <summary>
        <CalendarDays size={17} />
        两周计划<span>第 {day} 天</span>
        <ChevronRight size={17} />
      </summary>
      <div className="plan-days" role="group" aria-label="计划日">
        {days.map((n) => (
          <button key={n} aria-label={'第 ' + n + ' 天'} aria-pressed={day === n} onClick={() => setDay(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="plan-rows">
        {courses.map((b) => {
          const pool =
            day === 13
              ? schedule(b, log, now).pending
              : day === 14
                ? b.questions.flatMap((q, i) => (selfCheck(q) ? [] : [i]))
                : rangeForDay(b.questions.length, day)
          const done = pool.filter((i) => log.latest.has(keyOf(b.id, i))).length
          return (
            <button
              key={b.id}
              disabled={!pool.length}
              onClick={() =>
                begin(
                  day === 14
                    ? start(b.id, '模拟考试', draw(pool, Math.min(10, pool.length), true), 15)
                    : start(b.id, day === 13 ? '错题重练' : '题册选练', pool),
                )
              }
            >
              <strong>{b.name}</strong>
              <span>
                {day === 14
                  ? '10 题 · 15 分钟'
                  : day === 13
                    ? '待重练 ' + pool.length + ' 题'
                    : b.questions[pool[0]].code + ' 至 ' + b.questions[pool.at(-1)!].code}
              </span>
              <small>
                {day === 14 ? '开始测验' : day === 13 ? '错题' : '已练 ' + done + ' / ' + pool.length}
              </small>
              <ArrowRight size={16} />
            </button>
          )
        })}
      </div>
    </details>
  )
}
export function StudyBook({ log, initial, begin, now }: Props) {
  const [id, select] = useState(courses.find((b) => b.id === initial)?.id ?? courses[0].id)
  const [view, setView] = useState('全部题目')
  const [year, setYear] = useState('')
  const [topic, setTopic] = useState('')
  const [type, setType] = useState('')
  const [query, setQuery] = useState('')
  const [progress, setProgress] = useState('')
  const [refs, setRefs] = useState(false)
  const bank = courses.find((c) => c.id === id)!
  const plan = schedule(bank, log, now)
  const included = bank.questions.flatMap((q, i) =>
    view === '全部题目' ||
    (view === '历年考题' && q.source) ||
    (view === '原创专项' && !q.source) ||
    (view === '到期复习' && plan.ready.includes(i))
      ? [i]
      : [],
  )
  const years = [...new Set(included.map((i) => yearOf(bank.questions[i].source)).filter(Boolean))]
    .sort()
    .reverse()
  const subset = included.filter((i) => !year || yearOf(bank.questions[i].source) === year)
  const topics = [...new Set(subset.map((i) => bank.questions[i].topic))]
  const byTopic = subset.filter((i) => !topic || bank.questions[i].topic === topic)
  const kinds = [...new Set(byTopic.map((i) => bank.questions[i].type))]
  const rows = byTopic.filter((i) => {
    const q = bank.questions[i]
    const last = log.latest.get(keyOf(id, i))
    return (
      (!type || q.type === type) &&
      (!progress ||
        (progress === '未练' ? !last : progress === '需复习' ? last && !last.correct : last?.correct)) &&
      [q.code ?? '', q.text, q.topic, ...q.options].some((s) =>
        s.toLowerCase().includes(query.trim().toLowerCase()),
      )
    )
  })
  const reset = () => {
    setYear('')
    setTopic('')
    setType('')
    setQuery('')
    setProgress('')
  }
  function switchTo(key: string) {
    select(key)
    reset()
  }
  function search(value: string) {
    const prefix = /^([HYEP])\d{0,3}$/i.exec(value.trim())
    if (prefix) {
      const course = meta.find((b) => b.letter === prefix[1].toUpperCase())
      if (course) {
        switchTo(course.id)
        setView('全部题目')
      }
    }
    setQuery(value)
  }
  const originKeys = [...new Set(subset.map((i) => bank.questions[i].source).filter((k): k is string => !!k))]
  return (
    <main className="container study-book">
      <div className="page-header">
        <h1>广东普通专升本 · 汉语言文学</h1>
        <button className="link" onClick={() => setRefs(!refs)} aria-expanded={refs}>
          <LibraryBig size={17} />
          考试与题源
        </button>
      </div>
      {refs && (
        <section className="references">
          <h2>2027 省统考 · 050101 汉语言文学</h2>
          <p>
            四科 {all.length} 题，含 {totalPast}{' '}
            道历年原句复练、回忆改编和考点改编题。题号依公开整理页，答案和解析由题册编写，未获官方整卷核验。具体要求以考试院和报考院校公布的目录为准。
          </p>
          <div className="resource-list">
            {[...policies, ...extraSources].map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={14} />
                {s.title}
              </a>
            ))}
          </div>
          <h3>复习间隔</h3>
          <p>
            答错或自评需复习，次日再练。首次答对后间隔 3 天，后续按 7 天、14 天、30
            天复习。同日重复作答不增加间隔。
          </p>
        </section>
      )}
      <div className="subject-list">
        {courses.map((b, i) => {
          const s = schedule(b, log, now)
          return (
            <button className="subject" key={b.id} aria-pressed={b.id === id} onClick={() => switchTo(b.id)}>
              <small>
                <span className="subject-role">{meta[i].role} · </span>
                {meta[i].points} 分 · {meta[i].minutes} 分钟
              </small>
              <strong>{b.name}</strong>
              <progress aria-label={b.name + '已练'} max={b.questions.length} value={s.completed} />
              <span>
                已练 {s.completed} / {b.questions.length} <b>到期 {s.ready.length}</b>
              </span>
            </button>
          )
        })}
      </div>
      <TwoWeeks log={log} begin={begin} now={now} />
      <div className="study-strip">
        <div>
          <h2>
            <History size={18} />
            今日练习
          </h2>
          <span>
            到期 {Math.min(10, plan.ready.length)} 题 · 新题{' '}
            {plan.planned.length - Math.min(10, plan.ready.length)} 道
          </span>
          {Number.isFinite(plan.next) && (
            <small>下次复习 {new Date(plan.next).toLocaleDateString('zh-CN')}</small>
          )}
        </div>
        <button
          className="primary"
          disabled={!plan.planned.length}
          onClick={() => begin(start(id, '今日练习', plan.planned))}
        >
          <Play size={16} />
          {plan.planned.length ? '开始今日练习' : '今日已完成'}
        </button>
      </div>
      <section className="browse">
        <div className="shelf">
          <Segments
            label="题目来源"
            choices={tabs}
            selected={view}
            change={(v) => {
              reset()
              setView(v)
            }}
          />
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              value={query}
              onChange={(e) => search(e.target.value)}
              aria-label="题册搜索"
              placeholder="题号、篇目、关键词"
            />
          </label>
        </div>
        <div className="selectors">
          {view === '历年考题' && (
            <Select
              label="年份"
              options={[{ id: '', name: '全部年份' }, ...years]}
              value={year}
              change={(y) => {
                setYear(y)
                setTopic('')
                setType('')
              }}
            />
          )}
          <Select
            label="专题"
            options={[{ id: '', name: '全部专题' }, ...topics]}
            value={topic}
            change={(v) => {
              setTopic(v)
              setType('')
            }}
          />
          <Select
            label="题型"
            options={[{ id: '', name: '全部题型' }, ...kinds]}
            value={type}
            change={setType}
          />
          <Select
            label="作答进度"
            options={[{ id: '', name: '全部进度' }, '未练', '需复习', '已掌握']}
            value={progress}
            change={setProgress}
          />
          <button className="link" onClick={reset}>
            <ListRestart size={15} />
            重置
          </button>
        </div>
        {view === '历年考题' && (
          <div className="origins">
            <h3>
              <FileText size={16} />
              历年来源
            </h3>
            {originKeys.map((k) => (
              <a key={k} href={sources[k].url} target="_blank" rel="noopener noreferrer">
                {yearOf(k)} · {sources[k].name}
                <ExternalLink size={13} />
              </a>
            ))}
          </div>
        )}
        <div className="browse-title">
          <h3>
            <BookOpen size={18} />
            {rows.length} 道题
          </h3>
          <button
            className="secondary"
            disabled={!rows.length}
            onClick={() =>
              begin(
                start(
                  id,
                  view === '历年考题' ? '历年考题' : view === '到期复习' ? '到期复习' : '题册选练',
                  rows,
                ),
              )
            }
          >
            练习本组
            <ArrowRight size={16} />
          </button>
        </div>
        {rows.map((i) => {
          const q = bank.questions[i]
          const last = log.latest.get(keyOf(id, i))
          return (
            <button
              key={i}
              className="catalog-row"
              onClick={() => begin(start(id, q.source ? '历年考题' : '题册选练', [i]))}
            >
              <b>{q.code}</b>
              <div>
                <small>
                  {q.source ? yearOf(q.source) + ' 年第 ' + q.number + ' 题 · ' : ''}
                  {q.form} · {q.topic} · {q.type}
                </small>
                <p>{q.text}</p>
              </div>
              {last ? (
                last.correct ? (
                  <CircleCheck size={17} className="green" aria-label="已掌握" />
                ) : (
                  <XCircle size={17} className="red" aria-label="需复习" />
                )
              ) : (
                <ArrowRight size={17} />
              )}
            </button>
          )
        })}
        {!rows.length && (
          <div className="no-items">
            {view === '到期复习' && !plan.ready.length ? '暂无到期题目' : '没有匹配的题目'}
          </div>
        )}
      </section>
    </main>
  )
}
