import { useRef, useState, type ChangeEvent } from 'react'
import {
  ArchiveRestore,
  Check,
  CircleAlert,
  Download,
  FileJson,
  FilePlus2,
  NotebookPen,
  Table2,
  Upload,
} from 'lucide-react'
import { example, importBank, type Bank } from './bank'
import { csvExample, importCsv } from './csv'
import { allBanks, restore, type Data } from './model'
import { currentData, recovery, tooLarge, update } from './store'
import { download, NumberField, readUpload, Segments } from './ui'

type Done = (msg: string) => void
export function Note({ initial, save }: { initial: string; save: (v: string) => void }) {
  const [text, change] = useState(initial)
  return (
    <div className="editor">
      <textarea
        autoFocus
        aria-label="我的笔记"
        value={text}
        maxLength={5000}
        onChange={(e) => change(e.target.value)}
        rows={8}
        placeholder="记下解题思路或容易出错的地方…"
      />
      <div className="form-head">
        <small>{text.length} / 5000</small>
        <button className="primary" disabled={!initial && !text.trim()} onClick={() => save(text.trim())}>
          <NotebookPen size={17} />
          {initial && !text.trim() ? '删除笔记' : '保存笔记'}
        </button>
      </div>
    </div>
  )
}
export function Goal({ initial, done }: { initial: number; done: Done }) {
  const [n, set] = useState(initial)
  return (
    <>
      <div className="field-row">
        每日答题量
        <NumberField label="每日答题量" initial={n} min={1} max={500} unit="题" change={set} />
      </div>
      <button
        className="primary wide-button"
        onClick={() => {
          update((d) => ({ ...d, goal: n }))
          done('今日目标已更新')
        }}
      >
        <Check size={17} />
        保存目标
      </button>
    </>
  )
}

function UploadFile({
  title,
  load,
  bank = false,
}: {
  title: string
  load: (v: string, filename: string) => void
  bank?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  async function handle(e: ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0]
    if (!file) return
    e.currentTarget.value = ''
    setError('')
    setReading(true)
    try {
      load(await readUpload(file), file.name)
    } catch (error) {
      setError(error instanceof Error ? error.message : '文件无法读取，请重新选择。')
    } finally {
      setReading(false)
    }
  }
  return (
    <div className="upload-action">
      <input
        type="file"
        aria-label={title}
        accept={bank ? '.csv,.json,text/csv,application/json' : '.json,application/json'}
        ref={ref}
        hidden
        onChange={handle}
      />
      <button className="secondary" disabled={reading} onClick={() => ref.current?.click()}>
        <Upload size={17} />
        {reading ? '正在读取' : title}
      </button>
      {error && (
        <p className="error" role="alert">
          <CircleAlert size={16} />
          {error}
        </p>
      )}
    </div>
  )
}
export function Import({ add }: { add: (b: Bank) => void }) {
  const [preview, setPreview] = useState<Bank | null>(null)
  function load(text: string, filename: string) {
    const d = currentData()
    const b = /\.csv$/i.test(filename) ? importCsv(text, allBanks(d)) : importBank(text, allBanks(d))
    if (tooLarge({ ...d, banks: [...d.banks, b] })) throw new Error('本机存储空间不足，请缩小题库。')
    setPreview(b)
  }
  if (preview)
    return (
      <div className="preview">
        <h3>{preview.name}</h3>
        <p>
          {preview.questions.length} 道题 · {new Set(preview.questions.map((q) => q.topic)).size} 个知识点
        </p>
        <div className="import-sample">{preview.questions[0].text}</div>
        <div className="actions">
          <button className="secondary" onClick={() => setPreview(null)}>
            重新选择
          </button>
          <button className="primary" onClick={() => add(preview)}>
            <FilePlus2 size={17} />
            确认导入
          </button>
        </div>
      </div>
    )
  return (
    <div className="import">
      <div className="import-template">
        <Table2 size={32} />
        <div>
          <h3>CSV 表格模板</h3>
          <small>中文表头 · UTF-8</small>
        </div>
        <button className="link" onClick={() => download('知练-题库模板', csvExample(), 'csv')}>
          <Download size={16} />
          下载 CSV
        </button>
      </div>
      <div className="import-template">
        <FileJson size={32} />
        <div>
          <h3>JSON 题库模板</h3>
          <small>单选、多选、判断</small>
        </div>
        <button className="link" onClick={() => download('知练-题库模板', example)}>
          <Download size={16} />
          下载 JSON
        </button>
      </div>
      <UploadFile title="选择题库文件" load={load} bank />
      <small className="limit-hint">每个题库最多 2000 道题</small>
    </div>
  )
}
export function backup() {
  download('知练-学习备份-' + new Date().toISOString().slice(0, 10), currentData())
}

export function Settings({
  d,
  done,
  openImport,
  restoreDone,
}: {
  d: Data
  done: Done
  openImport: () => void
  restoreDone: (data: Data) => void
}) {
  const [pending, setPending] = useState<Data | null>(null)
  const [nickname, setName] = useState(d.nickname)
  const [large, setLarge] = useState(d.large)
  const [goal, setGoal] = useState(d.goal)
  if (pending)
    return (
      <div className="preview">
        <h3>
          <ArchiveRestore size={18} />
          确认恢复备份？
        </h3>
        <p>
          备份中有 {allBanks(pending).length} 个题库、{pending.history.length} 条历史记录和{' '}
          {pending.stars.length} 道收藏题。
        </p>
        <p>恢复会替换本机当前的学习记录、题库和设置。</p>
        <button className="link" onClick={backup}>
          <Download size={16} />
          先导出当前备份
        </button>
        <div className="actions">
          <button className="secondary" onClick={() => setPending(null)}>
            取消
          </button>
          <button className="primary" onClick={() => restoreDone(pending)}>
            确认恢复
          </button>
        </div>
      </div>
    )
  return (
    <div className="settings">
      <div className="fields">
        <label className="field-row">
          昵称
          <input value={nickname} maxLength={16} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="field-row">
          题目字号
          <Segments
            label="题目字号"
            choices={['标准', '大字']}
            selected={large ? '大字' : '标准'}
            change={(v) => setLarge(v === '大字')}
          />
        </div>
        <div className="field-row">
          每日目标
          <NumberField label="每日答题量" initial={goal} min={1} max={500} unit="题" change={setGoal} />
        </div>
      </div>
      <section className="data-tools">
        <div className="form-head">
          <h3>本机数据</h3>
          <button className="link" onClick={openImport}>
            <FilePlus2 size={16} />
            导入题库
          </button>
        </div>
        <p className="quiet">进度保存在当前浏览器，清理浏览器数据前请先备份。</p>
        <div className="data-actions">
          <button className="secondary" onClick={backup}>
            <Download size={17} />
            导出备份
          </button>
          <UploadFile
            title="恢复备份"
            load={(text) => {
              const next = restore(text)
              if (tooLarge(next)) throw new Error('此备份超过本机存储容量。')
              setPending(next)
            }}
          />
        </div>
        {recovery() && (
          <button className="link" onClick={() => download('知练-原始存档', recovery())}>
            导出原始存档
          </button>
        )}
      </section>
      <button
        className="primary wide-button"
        disabled={!nickname.trim()}
        onClick={() => {
          update((p) => ({ ...p, nickname: nickname.trim(), large, goal }))
          done('设置已保存')
        }}
      >
        <Check size={17} />
        保存设置
      </button>
    </div>
  )
}
