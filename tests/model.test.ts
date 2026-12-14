import { test } from 'node:test'
import assert from 'node:assert/strict'
import { example, importBank } from '../src/bank'
import { builtins } from '../src/questions'
import { csvExample, importCsv } from '../src/csv'
import {
  activity,
  closePractice,
  draw,
  editCurrent,
  finishRound,
  freshData,
  handIn,
  keyOf,
  pick,
  pool,
  replacePractice,
  restore,
  start,
  submitPractice,
  summary,
  timeLabel,
  timeLeft,
  today,
  type Round,
} from '../src/model'

const bank = builtins[0]
const answer = (r: Round, choice: string, now = Date.now()) =>
  submitPractice(
    editCurrent(r, (e) => ({ ...e, pick: choice })),
    now,
  )
const bankFile = JSON.stringify(example)
test('内置题库通过导入校验，答案均可由选项表示', () => {
  assert.deepEqual(
    builtins.map((b) => b.questions.length),
    [60, 20],
  )
  for (const b of builtins) {
    const imported = importBank(JSON.stringify(b), [])
    assert.deepEqual(imported.questions, b.questions)
    for (const q of b.questions) {
      const selected = [...q.answer].reverse().reduce((a, l) => pick(q, a, l), '')
      assert.equal(selected, q.answer)
    }
  }
})
test('按知识点和题型筛选，抽题不重复且不改变原题库', () => {
  const set = pool(bank, '数据库基础', '单选题')
  const old = [...set]
  assert.ok(set.length > 1)
  for (let n = 0; n < 10; n++) {
    const sampled = draw(set, set.length, true)
    assert.deepEqual([...sampled].sort(), [...set].sort())
  }
  assert.deepEqual(draw(set, 2, false), old.slice(0, 2))
  assert.deepEqual(set, old)
  assert.throws(() => draw([1, 1, 2], 3, true))
  assert.throws(() => draw(set, 0, false))
  assert.throws(() => draw(set, 1.2, true))
})
test('单选切换、多选排序、漏选和多选不得分、判断题可改选', () => {
  const [single, multi, judge] = bank.questions
  assert.equal(pick(single, 'A', 'B'), 'B')
  assert.equal(pick(single, 'A', 'A'), '')
  assert.equal(pick(single, 'C', 'H'), 'C')
  assert.equal(pick(judge, 'A', 'B'), 'B')
  assert.equal(pick(multi, pick(multi, 'D', 'A'), 'C'), 'ACD')
  assert.equal(pick(multi, 'ACD', 'C'), 'AD')
  const r = start(bank.id, '顺序练习', [1])
  assert.equal(summary(answer(r, 'AC'), bank).score, 0)
  assert.equal(summary(answer(r, 'ABCD'), bank).score, 0)
  assert.equal(summary(answer(r, 'ACD'), bank).score, 100)
})
test('练习不提交空答案，提交后不能改选或重复计分', () => {
  const r = freshData().practice
  assert.equal(submitPractice(r), r)
  const ok = answer(r, 'B')
  assert.deepEqual(answer(ok, 'A'), ok)
  assert.equal(summary(ok, bank).score, 100)
  const d = closePractice({ ...freshData(), practice: ok })
  assert.equal(closePractice(d), d)
  assert.equal(activity(d).attempts.length, 1)
})
test('未提交的选择不计入历史，也不进入错题本', () => {
  const r = answer(start(bank.id, '顺序练习', [0, 1]), 'B')
  const draft = editCurrent({ ...r, current: 1 }, (e) => ({ ...e, pick: 'A' }))
  const finished = finishRound(draft)
  assert.equal(finished.entries[1].pick, '')
  assert.deepEqual(summary(finished, bank), {
    answered: 1,
    blank: 1,
    total: 2,
    right: 1,
    wrong: 0,
    score: 100,
  })
  assert.equal(activity({ ...freshData(), practice: draft }).wrong.length, 0)
})
test('错题按最近一次作答更新，正确重练清除错题且保留历史', () => {
  const now = Date.now()
  const first = answer(start(bank.id, '顺序练习', [0], 0, now), 'C', now + 10)
  const bad = { ...freshData(), practice: first }
  assert.equal(activity(bad).wrong.length, 1)
  const next = replacePractice(bad, start(bank.id, '错题重练', [0], 0, now + 30), now + 30)
  const corrected = { ...next, practice: answer(next.practice, 'B', now + 40) }
  assert.equal(activity(corrected).wrong.length, 0)
  assert.equal(activity(corrected).misses.get(keyOf(bank.id, 0)), 1)
  assert.equal(activity(corrected).attempts.length, 2)
  assert.equal(summary(corrected.history[0], bank).wrong, 1)
  assert.equal(activity(corrected).byDay.get(today(now + 40))! >= 1, true)
})
test('考试按全卷计分，提交前隐藏对错，未答不增加学习量', () => {
  const now = Date.now()
  const exam = editCurrent(start(bank.id, '模拟考试', [0, 1, 2], 30, now), (e) => ({
    ...e,
    pick: 'B',
    marked: true,
  }))
  assert.equal(submitPractice(exam), exam)
  const d = { ...freshData(), exam }
  assert.equal(activity(d).attempts.length, 0)
  const submitted = handIn(d, now + 3000)
  assert.deepEqual(summary(submitted.history[0], bank), {
    answered: 1,
    blank: 2,
    total: 3,
    right: 1,
    wrong: 0,
    score: 33,
  })
  assert.equal(activity(submitted).attempts.length, 1)
  assert.equal(submitted.history[0].entries[0].marked, true)
  assert.equal(submitted.history[0].elapsed, 3000)
  assert.equal(handIn(submitted), submitted)
  assert.equal(submitted.practice, d.practice)
})
test('考试时间显示不超过设定值，超时交卷使用原截止点', () => {
  const r = start(bank.id, '模拟考试', [0], 30, 10000)
  assert.equal(timeLeft(r, 9999), 1800)
  assert.equal(timeLeft(r, 10000), 1800)
  assert.equal(timeLeft(r, 11000), 1799)
  assert.equal(timeLeft(r, 1809999), 1)
  assert.equal(timeLeft(r, 1810000), 0)
  assert.equal(timeLeft(r, 1910000), 0)
  assert.equal(finishRound(r, 1920000).finished, 1810000)
  assert.equal(timeLabel(1800), '30:00')
  assert.equal(timeLabel(6010), '01:40:10')
})
test('备份往返保留自有题库、收藏、笔记、历史、草稿与进行中的试卷', () => {
  const d = freshData()
  const custom = importBank(bankFile, builtins)
  d.banks.push(custom)
  d.stars.push(keyOf(custom.id, 0))
  d.notes[keyOf(custom.id, 1)] = '测试笔记'
  d.practice = editCurrent(d.practice, (e) => ({ ...e, pick: 'A' }))
  d.history = [finishRound(answer(start(custom.id, '顺序练习', [0]), 'B'))]
  d.exam = start(custom.id, '模拟考试', [0, 2, 1], 1)
  assert.deepEqual(restore(JSON.stringify(d)), d)
})
test('拒绝非法 JSON、失效题号、重复题号、异常答案和缺少题库的备份', () => {
  assert.throws(() => restore('{'))
  assert.throws(() => restore(bankFile))
  for (const change of [
    { index: 10000 },
    { index: 1 },
    { pick: 'AA' },
    { pick: 'Z' },
    { pick: 'D', submittedAt: 1 },
  ]) {
    const d = freshData()
    Object.assign(d.practice.entries[0], change)
    assert.throws(() => restore(JSON.stringify(d)))
  }
  const d = freshData()
  d.practice.bankId = 'absent'
  assert.throws(() => restore(JSON.stringify(d)))
})
test('题库导入中文报错并指明题号，接受 BOM 和小写答案', () => {
  assert.equal(importBank('\uFEFF' + bankFile.replace('"C"', '"c"'), []).questions[0].answer, 'C')
  assert.throws(() => importBank(bankFile, [importBank(bankFile, [])]), /同名/)
  for (const wrong of [
    { answer: 'E' },
    { answer: 'AA' },
    { options: ['1', '1'] },
    { type: '多选题' },
    { difficulty: '难' },
    { text: '  ' },
    { explanation: '' },
  ]) {
    const bad = JSON.stringify({
      ...example,
      questions: [example.questions[1], { ...example.questions[0], ...wrong }],
    })
    assert.throws(() => importBank(bad, []), /第 2 题/)
  }
  assert.throws(
    () =>
      importBank(JSON.stringify({ ...example, questions: [example.questions[0], example.questions[0]] }), []),
    /重复/,
  )
})

test('CSV 可往返，支持字段内换行、逗号和引号，并校验表头、列数和题库名', () => {
  const csv = csvExample()
  assert.deepEqual(importCsv(csv, []).questions, example.questions)
  const quoted = csv.replace(example.questions[0].text, '"A, B 和 ""C""\n选哪个？"')
  assert.equal(importCsv(quoted, []).questions[0].text, 'A, B 和 "C"\n选哪个？')
  assert.throws(() => importCsv(csv.replace('题库名称', '别的列'), []), /表头/)
  assert.throws(() => importCsv(csv.replace('基础运算,', ''), []), /第 1 题/)
  assert.throws(() => importCsv(csv.replace('我的练习题库', '改名'), []), /第 2 题/)
})
