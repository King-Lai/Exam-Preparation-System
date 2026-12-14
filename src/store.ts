import { useSyncExternalStore } from 'react'
import { freshData, handIn, restore, type Data } from './model'
import { courses } from './gd'

const key = 'zhilian:learning:v1'
let raw: string | null = null
let warning = ''
let data: Data
let damaged = false

try {
  raw = localStorage.getItem(key)
  data = raw === null ? freshData(courses[0]) : restore(raw)
} catch {
  data = freshData(courses[0])
  damaged = raw !== null
  warning = damaged
    ? '本机已有存档无法读取，已保留原文件。当前练习仅临时保存。'
    : '浏览器禁用了本地存储，当前练习仅临时保存。'
}
const subscribers = new Set<() => void>()
function notify() {
  subscribers.forEach((fn) => fn())
}
function subscribe(fn: () => void) {
  subscribers.add(fn)
  return () => {
    subscribers.delete(fn)
  }
}
export const useData = () => useSyncExternalStore(subscribe, () => data)
export const useWarning = () => useSyncExternalStore(subscribe, () => warning)
export const currentData = () => data
export const recovery = () => (damaged ? raw : null)
export const tooLarge = (newData: Data) => JSON.stringify(newData).length > 4_700_000

export function update(change: (previous: Data) => Data, replace = false) {
  const next = change(data)
  if (next === data) return
  data = next
  if (!damaged || replace) {
    try {
      if (!replace && raw !== localStorage.getItem(key)) {
        warning = '另一窗口已更新存档。此窗口的改动仅临时保存，请先备份再刷新。'
        notify()
        return
      }
      const serialized = JSON.stringify(next)
      localStorage.setItem(key, serialized)
      raw = serialized
      warning = ''
      damaged = false
    } catch {
      warning = '本机未能写入进度。请及时导出备份，避免关闭后丢失数据。'
    }
  }
  notify()
}

export function submitExpired(now = Date.now()) {
  if (!data.exam || data.exam.started + data.exam.duration > now) return false
  update((d) => handIn(d, now))
  return true
}

window.addEventListener('storage', (event) => {
  if ((event.key === key || event.key === null) && event.newValue !== raw) {
    warning = '其他窗口更新了存档，请刷新读取最新进度。当前窗口的临时改动可导出备份。'
    notify()
  }
})
