import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookMarked,
  BookOpenCheck,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  CircleAlert,
  ClipboardList,
  FileText,
  ListOrdered,
  Pause,
  Pencil,
  Play,
  Settings2,
  Shuffle,
  SlidersHorizontal,
  Star,
  Target,
  X,
} from 'lucide-react'
import { AnswerCard, QuestionReview, StudyTools, WorkArea } from './answer'
import {
  activity,
  studyBanks,
  closePractice,
  editCurrent,
  getBank,
  handIn,
  isExam,
  keyOf,
  pick,
  replacePractice,
  start,
  submitPractice,
  timeLabel,
  timeLeft,
  today,
  type Data,
  type Round,
} from './model'
import { currentData, submitExpired, update, useData, useWarning } from './store'
import { Collection, Records, Report, type Inspect } from './library'
import { ExamIntro, Setup } from './setup'
import { backup, Goal, Import, Note, Settings } from './preferences'
import { Dialog, Tool } from './ui'
import avatar from './assets/avatar.png'
import mark from './assets/mark.png'
import './style.css'
import { isTyped, selfCheck } from './bank'
import { StudyBook } from './book'
import './book.css'

const navigation = [
  ['刷题练习', BookOpenCheck],
  ['四科题册', FileText],
  ['模拟考试', ClipboardList],
  ['错题本', BookMarked],
  ['我的收藏', Star],
  ['学习记录', ChartNoAxesCombined],
] as const
type Page = (typeof navigation)[number][0]
type Layer =
  | '练习设置'
  | '设置'
  | '今日目标'
  | '我的笔记'
  | '导入题库'
  | '答题卡'
  | '练习已暂停'
  | '结束练习'
  | '提交试卷'
  | '更换练习'
  | '题目详情'
const scrollUp = () => window.scrollTo({ top: 0, behavior: 'instant' })

function Header({
  active,
  exam,
  go,
  settings,
  nickname,
}: {
  active: Page
  exam: boolean
  go: (p: Page) => void
  settings: () => void
  nickname: string
}) {
  return (
    <header className="top">
      <div className="container top-inner">
        <button className="brand" disabled={exam} onClick={() => go('刷题练习')}>
          <img alt="" src={mark} />
          知练
        </button>
        <nav>
          {navigation.map(([label, Icon]) => (
            <button
              key={label}
              aria-current={active === label ? 'page' : undefined}
              disabled={exam}
              onClick={() => go(label)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="user-tools">
          {exam ? (
            <span className="exam-in-progress">考试中</span>
          ) : (
            <>
              <Tool label="设置" icon={Settings2} size={21} action={settings} />
              <span className="divider" />
              <button
                className="avatar"
                onClick={settings}
                title={nickname}
                aria-label={'个人设置，' + nickname}
              >
                <img src={avatar} alt="" />
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
function GoalPanel({ count, goal, edit }: { count: number; goal: number; edit: () => void }) {
  return (
    <section className="goal-panel" aria-label="今日目标">
      <div>
        <h2>
          <Target size={18} />
          今日目标
        </h2>
        <Tool icon={Pencil} label="编辑今日目标" action={edit} size={14} />
      </div>
      <p>
        <b>{count}</b>
        <span>/ {goal} 题</span>
      </p>
      <progress
        title={'已完成 ' + count + ' 题'}
        aria-label="今日进度"
        max={goal}
        value={Math.min(count, goal)}
      />
    </section>
  )
}
function useClock(r: Round, running: boolean, expired: () => void) {
  const [now, setNow] = useState(Date.now)
  const ref = useRef(0)
  const onExpired = useRef(expired)
  onExpired.current = expired
  const exam = isExam(r)
  useEffect(() => {
    function flush() {
      const time = Date.now()
      const delta = ref.current ? Math.max(0, time - ref.current) : 0
      ref.current = 0
      if (!delta) return
      update((d) =>
        d.practice.id !== r.id || d.practice.finished !== null
          ? d
          : { ...d, practice: { ...d.practice, elapsed: d.practice.elapsed + delta } },
      )
    }
    function tick() {
      const time = Date.now()
      if (exam && submitExpired(time)) onExpired.current()
      if (!exam && running && !document.hidden) {
        if (ref.current && time - ref.current > 10000) flush()
        if (!ref.current) ref.current = time
      } else if (ref.current) flush()
      setNow(time)
    }
    tick()
    const timer = window.setInterval(tick, exam ? 250 : 1000)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [r.id, exam, running])
  const elapsed = r.elapsed + (ref.current ? Math.max(0, now - ref.current) : 0)
  return { now, seconds: exam ? timeLeft(r, now) : Math.floor(elapsed / 1000) }
}

function App() {
  const d = useData()
  const warning = useWarning()
  const log = useMemo(() => activity(d), [d.history, d.practice.entries, d.practice.finished, d.banks])
  const [page, setPage] = useState<Page>('刷题练习')
  const [layer, setLayer] = useState<Layer | null>(null)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState<Round | null>(null)
  const [report, showReport] = useState<Round | null>(null)
  const [detail, inspect] = useState<Inspect | null>(null)
  const [setupBank, changeBank] = useState('')
  const [examBank, changeExamBank] = useState('')
  const [importFor, setImportFor] = useState<'practice' | 'exam'>('practice')
  const r = d.exam ?? d.practice
  const bank = getBank(d, r.bankId)
  const exam = !!d.exam
  const active = exam ? '模拟考试' : page
  const item = r.entries[r.current]
  const q = bank.questions[item.index]
  const isWorking = exam || (!report && page === '刷题练习' && !r.finished)
  const uninterrupted = isWorking && (!layer || layer === '答题卡' || layer === '我的笔记')
  const { now, seconds } = useClock(r, uninterrupted, () => doneExam(true))
  const close = () => {
    setLayer(null)
    inspect(null)
    setPending(null)
  }
  const modal = (name: Layer) => {
    setMessage('')
    setLayer(name)
  }
  useEffect(() => {
    if (!message) return
    const id = window.setTimeout(() => setMessage(''), 2600)
    return () => window.clearTimeout(id)
  }, [message])
  useEffect(() => {
    document.title = '知练 · ' + (report ? '答题报告' : active)
  }, [active, report])
  function go(p: Page) {
    if (currentData().exam) return
    showReport(null)
    close()
    setPage(p)
    scrollUp()
  }
  function done(msg: string) {
    close()
    setMessage(msg)
  }
  function doneExam(timeout: boolean) {
    const result = currentData().history[0]
    if (!result || !isExam(result)) return
    go('模拟考试')
    showReport(result)
    setMessage(timeout ? '考试时间到，已自动交卷' : '试卷已提交')
  }
  function mutate(fn: (r: Round) => Round) {
    if (submitExpired()) {
      doneExam(true)
      return
    }
    update((prev) =>
      prev.exam ? { ...prev, exam: fn(prev.exam) } : { ...prev, practice: fn(prev.practice) },
    )
  }
  function jump(i: number) {
    if (i < 0 || i >= r.entries.length) return
    close()
    mutate((v) => ({ ...v, current: i }))
    scrollUp()
  }
  function choose(letter: string) {
    if (item.submittedAt !== null) return
    setMessage('')
    mutate((v) => editCurrent(v, (e) => ({ ...e, pick: pick(q, e.pick, letter) })))
  }
  function confirm() {
    if (exam || item.submittedAt !== null) return
    if (!item.pick.trim()) {
      setMessage(isTyped(q) ? '请先写下答案或思路' : '请先选择答案')
      return
    }
    if (selfCheck(q)) {
      mutate((v) => editCurrent(v, (e) => ({ ...e, revealed: true })))
      return
    }
    mutate((v) => submitPractice(v))
  }
  function end() {
    modal(exam ? '提交试卷' : '结束练习')
  }
  function endNow() {
    if (exam) {
      const expired = submitExpired()
      if (!expired) update((prev) => handIn(prev))
      doneExam(expired)
    } else {
      update((prev) => closePractice(prev))
      go('刷题练习')
    }
  }
  function startPractice(next: Round) {
    update((prev) => replacePractice(prev, { ...next, started: Date.now() }))
    go('刷题练习')
  }
  function begin(next: Round) {
    if (isExam(next)) {
      go('模拟考试')
      update((prev) => ({ ...prev, exam: next }))
    } else if (!d.practice.finished && d.practice.entries.some((e) => e.pick)) {
      setPending(next)
      modal('更换练习')
    } else startPractice(next)
  }
  function setup(id = d.practice.bankId) {
    changeBank(id)
    modal('练习设置')
  }
  function openImport(to: 'practice' | 'exam') {
    setImportFor(to)
    modal('导入题库')
  }
  const currentKey = detail ? keyOf(detail.bankId, detail.entry.index) : keyOf(bank.id, item.index)
  const starred = d.stars.includes(currentKey)
  const tools = {
    starred,
    noted: !!d.notes[currentKey],
    note: () => modal('我的笔记'),
    star: () => {
      update((prev) => ({
        ...prev,
        stars: starred ? prev.stars.filter((k) => k !== currentKey) : [currentKey, ...prev.stars],
      }))
      if (!detail) setMessage(starred ? '已取消收藏' : '已加入我的收藏')
    },
  }
  const open = (value: Inspect) => {
    inspect(value)
    modal('题目详情')
  }
  const pause = () => modal('练习已暂停')
  const card = { bank, r, remaining: seconds, pause, jump, end }
  const selected = r.entries.filter((e) => (exam ? e.pick.trim() : e.submittedAt !== null)).length
  const missed = r.entries.length - selected
  const marked = r.entries.filter((e) => e.marked).length
  const completed =
    report ?? (!exam && active === '刷题练习' && d.practice.finished !== null ? d.practice : null)
  const ModeIcon = r.mode === '随机练习' ? Shuffle : ListOrdered

  useEffect(() => {
    if (layer || !isWorking) return
    function keyboard(e: KeyboardEvent) {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
      if ((e.target as HTMLElement)?.matches('input,textarea,select,[contenteditable]')) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        jump(r.current + (e.key === 'ArrowLeft' ? -1 : 1))
      } else if (e.key === 'Enter' && !(e.target as HTMLElement)?.closest('button')) {
        e.preventDefault()
        if (!exam && item.submittedAt === null) confirm()
        else if (r.current < r.entries.length - 1) jump(r.current + 1)
        else end()
      } else if (/^[a-h1-8]$/i.test(e.key)) {
        const letter = /\d/.test(e.key) ? String.fromCharCode(64 + Number(e.key)) : e.key.toUpperCase()
        choose(letter)
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })

  function restoreDone(next: Data) {
    update(() => next, true)
    changeExamBank('')
    setPage('刷题练习')
    showReport(null)
    done('备份已恢复')
    scrollUp()
  }
  return (
    <div className={'app' + (d.large ? ' large' : '') + (exam ? ' exam' : '')}>
      <Header active={active} exam={exam} go={go} nickname={d.nickname} settings={() => modal('设置')} />
      {warning && (
        <div className="storage-warning" role="alert">
          <CircleAlert size={17} />
          {warning}
          {!exam && <button onClick={backup}>导出备份</button>}
        </div>
      )}
      {isWorking ? (
        <main className="container study">
          <div className="toolbar">
            <div className="title-cluster">
              <h1>
                {exam ? (
                  bank.name
                ) : (
                  <button onClick={() => setup()} aria-label={'选择题库，' + bank.name}>
                    {bank.name}
                    <ChevronDown size={19} />
                  </button>
                )}
              </h1>
              <span className="divider" />
              <span className="mode">
                {exam ? <FileText size={17} /> : <ModeIcon size={18} />}
                {r.mode}
              </span>
            </div>
            {exam ? (
              <button className="secondary" onClick={end}>
                交卷
                <ArrowRight size={16} />
              </button>
            ) : (
              <button className="switch" onClick={() => setup()}>
                <SlidersHorizontal size={17} />
                练习设置
              </button>
            )}
          </div>
          <div className="study-layout">
            <WorkArea
              write={(s) => mutate((v) => editCurrent(v, (e) => ({ ...e, pick: s })))}
              rate={(rating) => mutate((v) => submitPractice(editCurrent(v, (e) => ({ ...e, rating }))))}
              {...card}
              {...tools}
              choose={choose}
              confirm={confirm}
              showCard={() => modal('答题卡')}
              mark={() => mutate((v) => editCurrent(v, (e) => ({ ...e, marked: !e.marked })))}
            />
            <aside>
              {!exam && (
                <GoalPanel
                  count={log.byDay.get(today(now)) ?? 0}
                  goal={d.goal}
                  edit={() => modal('今日目标')}
                />
              )}
              <AnswerCard {...card} />
            </aside>
          </div>
        </main>
      ) : completed ? (
        <Report
          r={completed}
          d={d}
          startOver={begin}
          inspect={open}
          backLabel={report ? (active === '学习记录' ? '返回记录' : '继续练习') : '新建练习'}
          back={() => {
            if (report) go(active === '学习记录' ? '学习记录' : '刷题练习')
            else setup()
          }}
        />
      ) : active === '四科题册' ? (
        <StudyBook log={log} initial={bank.id} begin={begin} now={now} />
      ) : active === '模拟考试' ? (
        <ExamIntro>
          <Setup
            key={examBank}
            exam
            banks={studyBanks(d)}
            initial={examBank || bank.id}
            onStart={begin}
            onImport={() => openImport('exam')}
          />
        </ExamIntro>
      ) : active === '学习记录' ? (
        <Records
          d={d}
          log={log}
          view={(v) => {
            showReport(v)
            scrollUp()
          }}
          practice={() => go('刷题练习')}
        />
      ) : (
        <Collection
          key={active}
          wrong={active === '错题本'}
          d={d}
          log={log}
          open={open}
          begin={begin}
          practice={() => go('刷题练习')}
        />
      )}
      {layer && (
        <Dialog
          key={layer}
          title={layer}
          wide={layer === '题目详情'}
          drawer={layer === '答题卡'}
          close={() => {
            if (layer === '我的笔记' && detail) modal('题目详情')
            else close()
          }}
        >
          {layer === '练习设置' && (
            <Setup
              banks={studyBanks(d)}
              initial={setupBank}
              previous={d.practice}
              onStart={begin}
              onImport={() => openImport('practice')}
            />
          )}
          {layer === '设置' && (
            <Settings d={d} done={done} openImport={() => openImport('practice')} restoreDone={restoreDone} />
          )}
          {layer === '今日目标' && <Goal initial={d.goal} done={done} />}
          {layer === '导入题库' && (
            <Import
              add={(added) => {
                update((prev) => ({ ...prev, banks: [...prev.banks, added] }))
                if (importFor === 'practice') setup(added.id)
                else {
                  changeExamBank(added.id)
                  done('题库已导入')
                }
              }}
            />
          )}
          {layer === '答题卡' && (
            <>
              <AnswerCard {...card} mobile />
              {!exam && (
                <button className="mobile-goal" onClick={() => modal('今日目标')}>
                  <Target size={16} />
                  今日目标 {log.byDay.get(today(now)) ?? 0} / {d.goal} 题<Pencil size={14} />
                </button>
              )}
            </>
          )}
          {layer === '练习已暂停' && (
            <div className="paused">
              <Pause size={27} />
              <strong>{timeLabel(seconds)}</strong>
              <button className="primary" onClick={close}>
                <Play size={17} />
                继续练习
              </button>
            </div>
          )}
          {layer === '我的笔记' && (
            <Note
              initial={d.notes[currentKey] ?? ''}
              save={(value) => {
                update((prev) => {
                  const notes = { ...prev.notes }
                  if (value) notes[currentKey] = value
                  else delete notes[currentKey]
                  return { ...prev, notes }
                })
                if (detail) modal('题目详情')
                else done(value ? '笔记已保存' : '笔记已删除')
              }}
            />
          )}
          {layer === '题目详情' && detail && (
            <>
              <QuestionReview
                q={getBank(d, detail.bankId).questions[detail.entry.index]}
                entry={detail.entry}
                note={d.notes[currentKey]}
              />
              <StudyTools {...tools} />
            </>
          )}
          {layer === '更换练习' && pending && (
            <>
              <p>当前练习尚未结束。已提交的题目会存入学习记录，未提交的选择会被清除。</p>
              <div className="actions">
                <button className="secondary" onClick={close}>
                  取消
                </button>
                <button className="primary" onClick={() => startPractice(pending)}>
                  确认更换
                  <ArrowRight size={17} />
                </button>
              </div>
            </>
          )}
          {(layer === '结束练习' || layer === '提交试卷') && (
            <>
              <p>
                共 {r.entries.length} 题，已答 {selected} 题，未答 {missed} 题。
                {exam && marked > 0 && '已标记 ' + marked + ' 题。'}
              </p>
              <p className="quiet">
                {exam
                  ? '交卷后不能修改，未答题计 0 分。'
                  : selected
                    ? '仅统计已提交的答案，结束后可回看解析。'
                    : '尚未提交答案，结束后将重新开始本组练习。'}
              </p>
              <div className="actions">
                <button className="secondary" onClick={close}>
                  继续答题
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    if (!exam && !selected)
                      startPractice({
                        ...start(
                          r.bankId,
                          r.mode,
                          r.entries.map((e) => e.index),
                        ),
                        filter: r.filter,
                      })
                    else endNow()
                  }}
                >
                  <Check size={16} />
                  {exam ? '确认交卷' : '确认结束'}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      {message && (
        <div className="toast" role="status">
          {message}
          <Tool label="关闭提示" icon={X} size={15} action={() => setMessage('')} />
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
