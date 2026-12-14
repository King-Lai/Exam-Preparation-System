import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, X, type LucideIcon } from 'lucide-react'
import { type Bank } from './bank'

export function Dialog({
  title,
  children,
  close,
  wide = false,
  drawer = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
  drawer?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      modal.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={(wide ? 'wide ' : '') + (drawer ? 'drawer' : '')}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-content">
        <header className="dialog-header">
          <h2>{title}</h2>
          <Tool label="关闭" icon={X} action={close} />
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Tool({
  label,
  icon: Icon,
  action,
  active = false,
  children,
  disabled = false,
  className = '',
  size = 19,
}: {
  label: string
  icon: LucideIcon
  action: () => void
  active?: boolean
  children?: ReactNode
  disabled?: boolean
  className?: string
  size?: number
}) {
  return (
    <button
      type="button"
      className={'tool ' + className + (active ? ' active' : '')}
      onClick={action}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      <Icon size={size} />
      {children}
    </button>
  )
}
export function Segments({
  choices,
  selected,
  change,
  label,
}: {
  choices: string[]
  selected: string
  change: (value: string) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="segments">
      {choices.map((choice) => (
        <button type="button" aria-pressed={selected === choice} key={choice} onClick={() => change(choice)}>
          {choice}
        </button>
      ))}
    </div>
  )
}
export function Select({
  label,
  value,
  options,
  change,
}: {
  label: string
  value: string
  options: (string | { name: string; id: string })[]
  change: (v: string) => void
}) {
  return (
    <div className="select">
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {options.map((option) =>
          typeof option === 'string' ? (
            <option key={option}>{option}</option>
          ) : (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ),
        )}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}

export function BankChoice({
  banks,
  selected,
  change,
}: {
  banks: Bank[]
  selected: string
  change: (id: string) => void
}) {
  return (
    <div className="choices">
      {banks.map((b) => (
        <button
          className="bank-choice"
          key={b.id}
          aria-pressed={b.id === selected}
          onClick={() => change(b.id)}
        >
          <strong>{b.name}</strong>
          <small>{b.questions.length} 题</small>
          {selected === b.id && <Check size={18} />}
        </button>
      ))}
    </div>
  )
}

export function NumberField({
  label,
  initial,
  min,
  max,
  unit,
  change,
}: {
  label: string
  initial: number
  min: number
  max: number
  unit: string
  change: (n: number) => void
}) {
  const [text, setText] = useState(String(initial))
  useEffect(() => setText(String(initial)), [initial])
  const safe = (n: number) => Math.max(min, Math.min(max, Math.round(n)))
  return (
    <div className="numeric">
      <button
        aria-label={'减少' + label}
        onClick={() => {
          change(safe(initial - 1))
          setText(String(safe(initial - 1)))
        }}
        disabled={initial <= min}
      >
        −
      </button>
      <label>
        <input
          type="text"
          inputMode="numeric"
          aria-label={label}
          value={text}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^0-9]/g, '').slice(0, 4)
            setText(raw)
            if (raw) change(safe(Number(raw)))
          }}
          onBlur={() => {
            const n = safe(Number(text))
            change(n)
            setText(String(n))
          }}
        />
        {unit}
      </label>
      <button
        aria-label={'增加' + label}
        onClick={() => {
          change(safe(initial + 1))
          setText(String(safe(initial + 1)))
        }}
        disabled={initial >= max}
      >
        +
      </button>
    </div>
  )
}
export function Empty({
  icon: Icon,
  title,
  text,
  action,
  button = '去练习',
}: {
  icon: LucideIcon
  title: string
  text: string
  action?: () => void
  button?: string
}) {
  return (
    <div className="empty">
      <Icon size={42} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="primary" onClick={action}>
          {button}
        </button>
      )}
    </div>
  )
}

export function download(name: string, data: unknown, format: 'json' | 'csv' = 'json') {
  const type = format === 'json' ? 'application/json' : 'text/csv'
  const url = URL.createObjectURL(
    new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], {
      type: type + ';charset=utf-8',
    }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.' + format
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export async function readUpload(file: File) {
  if (file.size > 12 * 1024 * 1024) throw new Error('文件过大，请选择 12 MB 以内的文件。')
  return await file.text()
}
