import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses } from '../src/gd'
import { sources, meta, rangeForDay } from '../src/gd/source'
import { isTyped, selfCheck, isCorrect } from '../src/bank'
import {
  activity,
  freshData,
  restore,
  editCurrent,
  submitPractice,
  start,
  replacePractice,
  summary,
} from '../src/model'
import { schedule } from '../src/repetition'

test('两周复习的新题阶段覆盖全部科目，没有重题漏题', () => {
  for (const b of courses) {
    const order = Array.from({ length: 12 }, (_, i) => rangeForDay(b.questions.length, i + 1)).flat()
    assert.deepEqual(
      order,
      b.questions.map((_, i) => i),
    )
  }
})

test('四科逐题校验编号、来源、选项和参考答案', () => {
  const codes = new Set<string>()
  const texts = new Set<string>()
  for (const [i, b] of courses.entries()) {
    assert.equal(meta[i].id, b.id)
    for (const [j, q] of b.questions.entries()) {
      assert.equal(q.code, meta[i].letter + String(j + 1).padStart(3, '0'))
      assert.ok(!codes.has(q.code!))
      assert.ok(!texts.has(q.text))
      codes.add(q.code!)
      texts.add(q.text)
      if (q.source) {
        assert.ok(q.number && sources[q.source].url.startsWith('https://'))
        assert.equal(q.source[0], q.code![0].toLowerCase())
        assert.notEqual(q.form, '原创专项')
      } else assert.equal(q.form, '原创专项')
      assert.ok(q.explanation.length > 6)
      assert.equal(isTyped(q), !q.options.length)
      if (!selfCheck(q)) {
        for (const correct of q.answer.split('|')) assert.equal(isCorrect({ pick: correct }, q), true)
        assert.equal(isCorrect({ pick: '' }, q), false)
      }
    }
  }
  assert.ok(codes.size >= 242)
})
test('默写保留用字区别，自动忽略标点，允许备选拼写', () => {
  assert.equal(isCorrect({ pick: '天 下 归 心。' }, courses[0].questions[12]), true)
  assert.equal(isCorrect({ pick: '天下归新' }, courses[0].questions[12]), false)
  assert.equal(isCorrect({ pick: 'HAVE ORGANISED' }, courses[2].questions[3]), true)
})
test('自评与默写计分一致，备份可恢复并保留自评', () => {
  const b = courses[0],
    d = freshData(b)
  d.practice = start(b.id, '题册选练', [25, 12])
  d.practice = submitPractice(
    editCurrent(d.practice, (e) => ({ ...e, pick: '想象与夸张', rating: false, revealed: true })),
  )
  d.practice = submitPractice(
    editCurrent({ ...d.practice, current: 1 }, (e) => ({ ...e, pick: '天下归心。' })),
  )
  const again = restore(JSON.stringify(d))
  assert.equal(summary(again.practice, b).score, 50)
  assert.equal(activity(again).wrong[0].index, 25)
  assert.equal(activity(again).wrong.length, 1)
})
test('复习队列按本地日期计算，同日重练不跨级，次日到期优先', () => {
  const b = courses[0]
  let d = freshData(b)
  const date = (day: number) => new Date(2026, 11, day, 12).valueOf()
  const submit = (day: number, choice: string) => {
    d = replacePractice(d, start(b.id, '到期复习', [0], 0, date(day)), date(day))
    d.practice = submitPractice(
      editCurrent(d.practice, (e) => ({ ...e, pick: choice })),
      date(day) + 1,
    )
  }
  submit(1, 'A')
  assert.equal(schedule(b, activity(d), date(1)).ready.length, 0)
  submit(1, 'B')
  assert.deepEqual(schedule(b, activity(d), date(2)).ready, [0])
  assert.equal(schedule(b, activity(d), date(2)).planned[0], 0)
  submit(2, 'B')
  assert.deepEqual(schedule(b, activity(d), date(4)).ready, [])
  assert.deepEqual(schedule(b, activity(d), date(5)).ready, [0])
  submit(5, 'B')
  assert.deepEqual(schedule(b, activity(d), date(12)).ready, [0])
  submit(12, 'A')
  assert.deepEqual(schedule(b, activity(d), date(13)).ready, [0])
})
