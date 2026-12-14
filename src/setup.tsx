import { useState } from 'react'
import { ArrowRight, BookOpen, Clock3, FilePlus2, ListChecks, Play, ShieldCheck } from 'lucide-react'
import { types, selfCheck, type Bank } from './bank'
import { continuation, draw, pool, start, type Mode, type Round } from './model'
import { BankChoice, NumberField, Segments, Select } from './ui'

interface Props {
  banks: Bank[]
  initial: string
  exam?: boolean
  onStart: (round: Round) => void
  onImport: () => void
  previous?: Round
}

export function Setup({ banks, initial, exam = false, onStart, onImport, previous }: Props) {
  const [selected, setSelected] = useState(initial)
  const [defaults] = useState(() =>
    previous && previous.bankId === initial && ['顺序练习', '随机练习'].includes(previous.mode)
      ? continuation(banks.find((b) => b.id === initial)!, previous)
      : null,
  )
  const [topic, setTopic] = useState(defaults?.topic ?? '')
  const [type, setType] = useState(defaults?.type ?? '')
  const [order, setOrder] = useState<Mode>(
    exam ? '模拟考试' : defaults && previous?.mode === '随机练习' ? '随机练习' : '顺序练习',
  )
  const [count, setCount] = useState(defaults?.count ?? 20)
  const [duration, setDuration] = useState(30)
  const bank = banks.find((b) => b.id === selected)!
  const eligible = (i: number) => !exam || !selfCheck(bank.questions[i])
  const topics = [...new Set(bank.questions.filter((_, i) => eligible(i)).map((q) => q.topic))]
  const indices = pool(bank, topic, type).filter(eligible)
  const available = indices.length
  const options = types.filter((t) => pool(bank, topic, t).some(eligible))
  const size = Math.min(available, count)
  const [position, setPosition] = useState(defaults?.position ?? 0)
  const [confirm, setConfirm] = useState(false)
  const from = position >= available ? 0 : position
  const sequential = order === '顺序练习'
  function submit() {
    if (!available) return
    if (exam && !confirm) {
      setConfirm(true)
      return
    }
    const list = sequential ? [...indices.slice(from), ...indices.slice(0, from)] : indices
    onStart({
      ...start(bank.id, order, draw(list, size, !sequential), exam ? duration : 0),
      filter: { topic, type },
    })
  }
  if (confirm)
    return (
      <div className="exam-confirm">
        <Clock3 size={38} />
        <h2>确认开始考试？</h2>
        <strong>
          {bank.name} · {size} 题 · {duration} 分钟
        </strong>
        <p>开始后无法暂停，关闭页面仍会计时。到时自动交卷，未答题计 0 分。</p>
        <div className="actions">
          <button className="secondary" onClick={() => setConfirm(false)}>
            返回调整
          </button>
          <button className="primary" onClick={submit}>
            <Play size={17} />
            开始计时
          </button>
        </div>
      </div>
    )
  return (
    <div className="setup">
      <div className="form-head">
        <h3>
          <BookOpen size={18} />
          选择题库
        </h3>
        <button className="link" onClick={onImport}>
          <FilePlus2 size={16} />
          导入题库
        </button>
      </div>
      <BankChoice
        banks={banks}
        selected={selected}
        change={(id) => {
          setSelected(id)
          setTopic('')
          setType('')
          setPosition(0)
        }}
      />
      <div className="fields">
        <div className="field-row">
          <span>知识点</span>
          <Select
            label="知识点"
            options={[{ id: '', name: '全部知识点' }, ...topics]}
            value={topic}
            change={(t) => {
              setTopic(t)
              setType('')
              setPosition(0)
            }}
          />
        </div>
        <div className="field-row">
          <span>题型</span>
          <Select
            label="题型"
            options={[{ id: '', name: '全部题型' }, ...options]}
            value={type}
            change={(v) => {
              setType(v)
              setPosition(0)
            }}
          />
        </div>
        {!exam && (
          <div className="field-row">
            <span>练习模式</span>
            <Segments
              label="练习模式"
              choices={['顺序练习', '随机练习']}
              selected={order}
              change={(v) => setOrder(v as Mode)}
            />
          </div>
        )}
        {sequential && (
          <div className="field-row">
            <span>起始题号</span>
            <NumberField
              label="起始题号"
              initial={from + 1}
              min={1}
              max={available}
              unit=""
              change={(v) => setPosition(v - 1)}
            />
          </div>
        )}
        <div className="field-row">
          <span>
            题量 <small>共 {available} 题</small>
          </span>
          <NumberField label="题量" initial={size} min={1} max={available} unit="题" change={setCount} />
        </div>
        {exam && (
          <div className="field-row">
            <span>考试时间</span>
            <NumberField
              label="考试时间"
              initial={duration}
              min={1}
              max={180}
              unit="分钟"
              change={setDuration}
            />
          </div>
        )}
      </div>
      {sequential && size + from > available && <p className="quiet">选至末题后，将从第 1 题继续。</p>}
      {exam && (
        <div className="rules">
          <ListChecks size={17} />
          限时自测 · 仅自动判分题 · 折算百分制
        </div>
      )}
      <button disabled={!size} className="primary wide-button" onClick={submit}>
        {exam ? '开始考试' : '开始练习'}
        <ArrowRight size={18} />
      </button>
    </div>
  )
}

export function ExamIntro({ children }: { children: React.ReactNode }) {
  return (
    <main className="centered page">
      <div className="page-header">
        <h1>模拟考试</h1>
        <span>
          <ShieldCheck size={17} />
          交卷后公布答案
        </span>
      </div>
      <div className="setup-wrap">{children}</div>
    </main>
  )
}
