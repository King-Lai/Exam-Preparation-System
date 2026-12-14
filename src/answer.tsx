import { useEffect, useRef } from 'react'
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Flag,
  Grid2X2,
  Lightbulb,
  ListChecks,
  PanelTopClose,
  Pause,
  PencilLine,
  Star,
  Timer,
  X,
} from 'lucide-react'
import { letters, isTyped, selfCheck, isCorrect, type Bank, type Question } from './bank'
import { sources, yearOf } from './gd/source'
import { isExam, statusOf, summary, timeLabel, type Entry, type Round, type Status } from './model'
import { Tool } from './ui'

export function Badge({ q }: { q: Question }) {
  return (
    <div className="badges">
      <span className="kind">{q.type}</span>
      <span
        className={
          'difficulty ' + (q.difficulty === '中等' ? 'medium' : q.difficulty === '困难' ? 'hard' : '')
        }
      >
        {q.difficulty}
      </span>
      <i />
      <span className="topic">{q.topic}</span>
    </div>
  )
}

export function QuestionView({
  q,
  item,
  index,
  review,
  exam,
  onPick,
  write,
  rate,
}: {
  q: Question
  item: Entry
  index?: number
  review: boolean
  exam: boolean
  onPick?: (l: string) => void
  write?: (s: string) => void
  rate?: (v: boolean) => void
}) {
  const multiple = q.type === '多选题'
  const subjective = selfCheck(q)
  const typed = isTyped(q)
  const reveal = review || !!item.revealed
  const reference = sources[q.source ?? '']
  const long = subjective || q.text.length > 78
  const correct = isCorrect(item, q)
  const ratingRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (item.revealed && !review) {
      ratingRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [item.index, item.revealed, review])
  return (
    <>
      {q.code && (
        <div className="provenance">
          <b>{q.code}</b>
          {q.source && (
            <span>
              {yearOf(q.source)} 年 · 第 {q.number} 题
            </span>
          )}
          <span>{q.form}</span>
          {reveal && !exam && reference && (
            <a href={reference.url} target="_blank" rel="noopener noreferrer">
              核对出处 ↗
            </a>
          )}
        </div>
      )}
      <h2 className={'question-text' + (long ? ' long-stem' : '')} id="question-text">
        {index !== undefined && <span className="question-index">{index + 1}.</span>}
        {q.text}
      </h2>
      {typed ? (
        <div className="typed-answer">
          {!reveal ? (
            <>
              <textarea
                aria-label="我的作答"
                placeholder={subjective ? '写下你的答案…' : '填写答案…'}
                rows={q.type === '写作题' ? 10 : subjective ? 6 : 2}
                value={item.pick}
                maxLength={6000}
                onChange={(e) => write?.(e.target.value)}
              />
              <small>
                {subjective ? '对照要点自评' : '自动核对'} ·{' '}
                {q.type === '写作题' && q.code?.startsWith('E')
                  ? item.pick.trim().split(/\s+/).filter(Boolean).length + ' 词'
                  : item.pick.length + ' 字'}
              </small>
            </>
          ) : (
            <>
              <h3>我的作答</h3>
              <p>{item.pick || '未作答'}</p>
            </>
          )}
        </div>
      ) : (
        <div className="options" role="group" aria-labelledby="question-text">
          {q.options.map((option, i) => {
            const l = letters[i]
            const chosen = item.pick.includes(l)
            const correct = q.answer.includes(l)
            const state = review ? (correct ? 'right' : chosen ? 'wrong' : '') : chosen ? 'chosen' : ''
            const EndIcon = state === 'wrong' ? X : Check
            return (
              <button
                key={l}
                type="button"
                className={'option ' + state}
                aria-pressed={chosen}
                disabled={review}
                onClick={() => onPick?.(l)}
              >
                <span className={'option-letter' + (multiple ? ' multiple' : '')}>{l}</span>
                <span>{option}</span>
                {state && <EndIcon className="result-symbol" size={20} />}
              </button>
            )
          })}
        </div>
      )}
      {reveal && !exam && (
        <div className="explanation" role="status">
          <div className="scoreline">
            {subjective ? (
              <strong className={item.rating ? 'green' : item.rating === false ? 'red' : ''}>
                {item.rating === true
                  ? '自评已掌握'
                  : item.rating === false
                    ? '自评需复习'
                    : item.pick
                      ? '待自评'
                      : '未作答'}
              </strong>
            ) : item.pick ? (
              correct ? (
                <strong className="green">
                  <CircleCheck size={18} />
                  回答正确
                </strong>
              ) : (
                <strong className="red">
                  <CircleX size={18} />
                  回答错误
                </strong>
              )
            ) : (
              <strong>未作答</strong>
            )}
            {!subjective && (
              <span>
                正确答案{' '}
                <b className="green">
                  {typed ? q.answer.split('|').join(' 或 ') : q.answer.split('').join('、')}
                </b>
              </span>
            )}
            {!typed && item.pick && (
              <span>
                你的答案{' '}
                <b className={q.answer === item.pick ? 'green' : 'red'}>{item.pick.split('').join('、')}</b>
              </span>
            )}
          </div>
          {subjective && (
            <div className="reference">
              <h3>参考答案</h3>
              <p>{q.answer}</p>
            </div>
          )}
          <h3>
            <Lightbulb size={18} />
            答案解析
          </h3>
          <p>{q.explanation}</p>
          {subjective && !review && rate && (
            <div className="rating" ref={ratingRef}>
              <button className="secondary" onClick={() => rate(false)}>
                <CircleX size={17} />
                需复习
              </button>
              <button className="primary" onClick={() => rate(true)}>
                <Check size={18} />
                已掌握
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}

type StudyToolsProps = { starred: boolean; noted: boolean; star: () => void; note: () => void }
export function StudyTools({ starred, noted, star, note }: StudyToolsProps) {
  return (
    <div className="study-tools">
      <Tool icon={PencilLine} active={noted} label={noted ? '查看笔记' : '写笔记'} action={note}>
        笔记
      </Tool>
      <Tool icon={Star} className="star" active={starred} label={starred ? '取消收藏' : '收藏'} action={star}>
        {starred ? '已收藏' : '收藏'}
      </Tool>
    </div>
  )
}

type AnswerProps = StudyToolsProps & {
  write: (s: string) => void
  rate: (v: boolean) => void
  bank: Bank
  r: Round
  remaining: number
  choose: (letter: string) => void
  confirm: () => void
  jump: (i: number) => void
  mark: () => void
  end: () => void
  showCard: () => void
  pause: () => void
}
export function WorkArea({
  write,
  rate,
  bank,
  r,
  remaining,
  choose,
  confirm,
  jump,
  mark,
  end,
  showCard,
  pause,
  ...tools
}: AnswerProps) {
  const item = r.entries[r.current]
  const q = bank.questions[item.index]
  const exam = isExam(r)
  const graded = item.submittedAt !== null
  const last = r.current === r.entries.length - 1
  const undone = r.entries.findIndex((e) => e.submittedAt === null)
  const buttonRef = useRef<HTMLDivElement>(null)
  const previous = useRef({ index: r.current, graded })
  useEffect(() => {
    if (previous.current.index === r.current && !previous.current.graded && graded) {
      buttonRef.current?.scrollIntoView({
        block: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
    previous.current = { index: r.current, graded }
  }, [r.current, graded])
  return (
    <section className="work-area" aria-label={exam ? '试卷' : '当前题目'}>
      <div className="mobile-summary">
        <button onClick={showCard}>
          <Grid2X2 size={16} />
          答题卡{' '}
          <b>
            {r.current + 1} / {r.entries.length}
          </b>
        </button>
        <button disabled={exam} onClick={pause}>
          <Timing seconds={remaining} exam={exam} />
          {!exam && <Pause size={15} />}
        </button>
      </div>
      <div className="question-bar">
        <Badge q={q} />
        {exam ? (
          <Tool label={item.marked ? '取消标记' : '标记本题'} icon={Flag} active={item.marked} action={mark}>
            {item.marked ? '已标记' : '标记'}
          </Tool>
        ) : (
          <StudyTools {...tools} />
        )}
      </div>
      <QuestionView
        q={q}
        index={r.current}
        item={item}
        review={graded}
        exam={exam}
        onPick={choose}
        write={write}
        rate={rate}
      />
      <div className="navigation" ref={buttonRef}>
        <button className="secondary prev" disabled={r.current === 0} onClick={() => jump(r.current - 1)}>
          <ChevronLeft size={18} />
          上一题
        </button>
        {!exam && !graded && !item.revealed && (
          <button className="primary submit" aria-disabled={!item.pick.trim()} onClick={confirm}>
            <Check size={19} />
            {selfCheck(q) ? '对照答案' : '提交答案'}
          </button>
        )}
        {exam && (
          <button className="secondary submit" onClick={showCard}>
            <Grid2X2 size={17} />
            答题卡
          </button>
        )}
        {last && (exam || (graded && undone === -1)) ? (
          <button className="primary next" onClick={end}>
            <ClipboardCheck size={18} />
            {exam ? '交卷' : '查看结果'}
          </button>
        ) : (
          <button
            className={exam || graded ? 'primary next' : 'secondary next'}
            disabled={last && !graded}
            onClick={() => jump(last ? undone : r.current + 1)}
          >
            {last && graded ? '去补答' : '下一题'}
            <ChevronRight size={18} />
          </button>
        )}
      </div>
    </section>
  )
}

export function Timing({ seconds, exam }: { seconds: number; exam: boolean }) {
  return (
    <span className={'timing' + (exam && seconds < 60 ? ' red' : '')}>
      <Timer size={17} />
      {timeLabel(seconds)}
    </span>
  )
}
const states: Record<Status, string> = {
  right: '正确',
  wrong: '错误',
  blank: '未答',
  draft: '待提交',
  done: '已答',
}
export function AnswerGrid({
  r,
  bank,
  jump,
  highlight = true,
}: {
  r: Round
  bank: Bank
  jump: (i: number) => void
  highlight?: boolean
}) {
  const grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = grid.current?.querySelector<HTMLButtonElement>('button[aria-current="step"]')
    const wrap = grid.current
    if (!el || !wrap) return
    if (el.offsetTop < wrap.scrollTop) wrap.scrollTop = el.offsetTop
    if (el.offsetTop + el.offsetHeight > wrap.scrollTop + wrap.clientHeight)
      wrap.scrollTop = el.offsetTop + el.offsetHeight - wrap.clientHeight
  }, [r.current, r.id])
  return (
    <div className="grid-numbers" ref={grid}>
      {r.entries.map((e, i) => {
        const state = statusOf(e, bank.questions[e.index], isExam(r))
        const label = '第 ' + (i + 1) + ' 题，' + states[state] + (e.marked ? '，已标记' : '')
        return (
          <button
            key={i}
            aria-label={label}
            title={label}
            aria-current={highlight && r.current === i ? 'step' : undefined}
            className={state}
            onClick={() => jump(i)}
          >
            {i + 1}
            {e.marked && <Flag className="flag" size={11} fill="currentColor" />}
          </button>
        )
      })}
    </div>
  )
}

export function AnswerCard({
  bank,
  r,
  remaining,
  pause,
  jump,
  end,
  mobile = false,
}: {
  bank: Bank
  r: Round
  remaining: number
  pause: () => void
  jump: (i: number) => void
  end: () => void
  mobile?: boolean
}) {
  const exam = isExam(r)
  const totals = summary(r, bank)
  const answered = exam ? r.entries.filter((e) => e.pick).length : totals.answered
  const legend: Status[] = exam ? ['done', 'blank'] : ['right', 'wrong', 'blank']
  if (!exam && r.entries.some((e) => e.pick && e.submittedAt === null)) legend.splice(2, 0, 'draft')
  return (
    <section className={'answer-card' + (mobile ? ' in-drawer' : '')}>
      <div className="answer-heading">
        {!mobile ? (
          <h2>
            <Grid2X2 size={19} />
            答题卡
          </h2>
        ) : (
          <h3>{exam ? '考试剩余' : '练习用时'}</h3>
        )}
        <div>
          <Timing seconds={remaining} exam={exam} />
          {!exam && <Tool icon={Pause} size={16} label="暂停练习" action={pause} />}
        </div>
      </div>
      <div className="summary-line">
        <span>
          已答 <b>{answered}</b> / {totals.total}
        </span>
        {exam ? (
          <span>
            已标记 <b>{r.entries.filter((e) => e.marked).length}</b>
          </span>
        ) : (
          <span>
            正确率 <b>{answered ? totals.score + '%' : '--'}</b>
          </span>
        )}
      </div>
      <AnswerGrid r={r} bank={bank} jump={jump} />
      <div className="legend">
        <span>
          <i className="current" />
          当前
        </span>
        {legend.map((s) => (
          <span key={s}>
            <i className={s} />
            {states[s]}
          </span>
        ))}
        {exam && (
          <span>
            <Flag size={13} color="#d58c21" />
            标记
          </span>
        )}
      </div>
      <button className={exam ? 'primary end' : 'secondary end'} onClick={end}>
        {exam ? <ListChecks size={17} /> : <PanelTopClose size={17} />}
        {exam ? '提交试卷' : '结束练习'}
      </button>
    </section>
  )
}

export function QuestionReview({ q, entry, note }: { q: Question; entry: Entry; note: string | undefined }) {
  return (
    <div className="question-review">
      <Badge q={q} />
      <QuestionView q={q} item={entry} review exam={false} />
      {note && (
        <section className="saved-note">
          <h3>
            <BookOpen size={16} />
            我的笔记
          </h3>
          <p>{note}</p>
        </section>
      )}
    </div>
  )
}
