import { chromium } from 'playwright'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { courses } from '../src/gd/index'
import { selfCheck, type Question } from '../src/bank'
import { meta, policies, sources, yearOf, rangeForDay } from '../src/gd/source'
const dir = 'output/pdf'
const file = dir + '/广东普通专升本-汉语言文学四科题册.pdf'
mkdirSync(dir, { recursive: true })
mkdirSync('tmp/pdfs', { recursive: true })
const mark = 'data:image/png;base64,' + readFileSync('src/assets/mark.png').toString('base64')
const art = 'data:image/png;base64,' + readFileSync('src/assets/goal.png').toString('base64')
const n = (i: number) => String(i).padStart(2, '0')
const t = (v: string) =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', '<br>')
const total = courses.flatMap((b) => b.questions)
const linked = total.filter((q) => q.source).length
const stats = meta.map((course, i) => ({ ...course, count: courses[i].questions.length }))
function block(q: Question, solution: boolean) {
  const number = q.code!
  const id = (solution ? 'a' : 'q') + number
  const link = (solution ? 'q' : 'a') + number
  let hint = q.form
  const details = (q.source ? yearOf(q.source) + ' 年 · 第 ' + q.number + ' 题 · ' : '') + hint
  const lines =
    q.type === '写作题' ? 8 : q.type === '材料题' ? 5 : selfCheck(q) ? 4 : q.options.length ? 0 : 1
  const optionSize = Math.max(...q.options.map((o) => o.length))
  const cols = optionSize < 8 ? 4 : optionSize < 20 ? 2 : 1
  const choices = q.options
    .map((o, i) => '<div><b>' + String.fromCharCode(65 + i) + '</b>' + t(o) + '</div>')
    .join('')
  const lead =
    '<div class="line"><a class="tag" href="#' +
    link +
    '">' +
    number +
    '</a><span>' +
    q.topic +
    ' · ' +
    q.type +
    '</span><small>' +
    details +
    '</small></div>'
  if (solution)
    return (
      '<article id="' +
      id +
      '">' +
      lead +
      '<div class="solution"><b>' +
      (selfCheck(q) ? '参考' : '答案') +
      '</b>' +
      t(q.answer.split('|').join(' 或 ')) +
      '</div><p class="explain">' +
      t(q.explanation) +
      '</p></article>'
    )
  return (
    '<article id="' +
    id +
    '">' +
    lead +
    '<div class="stem">' +
    t(q.text) +
    '</div>' +
    (choices
      ? '<div class="choices" style="grid-template-columns:repeat(' +
        cols +
        ',minmax(0,1fr))">' +
        choices +
        '</div>'
      : '') +
    (q.type === '写作题' ? '<div class="writing">以下区域用于列提纲，全文可另附纸。</div>' : '') +
    '<div class="lines">' +
    '<i></i>'.repeat(lines) +
    '</div></article>'
  )
}
const css = readFileSync('scripts/print.css', 'utf8')
const html =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>广东普通专升本 · 汉语言文学四科题册</title><style>' +
  css +
  '</style></head><body></body></html>'
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined })
try {
  const page = await browser.newPage()
  await page.emulateMedia({ media: 'print' })
  await page.setContent(html)
  const sections = [false, true].flatMap((answer) =>
    courses.map((bank, i) => ({
      name: bank.name,
      answer,
      letter: meta[i].letter,
      blocks: bank.questions.map((q) => block(q, answer)),
    })),
  )
  const batches = await page.evaluate(async (sections) => {
    await document.fonts.ready
    const bucket = document.createElement('main')
    bucket.className = 'body'
    document.body.appendChild(bucket)
    const limit = bucket.getBoundingClientRect().height - 3
    const all = sections.map((section) => {
      const pages: string[][] = []
      let sum = 0,
        items: string[] = []
      for (const html of section.blocks) {
        bucket.innerHTML = html
        const height = bucket.firstElementChild!.getBoundingClientRect().height
        if (height > limit) throw new Error('题块超过单页')
        if (sum + height > limit) {
          pages.push(items)
          sum = 0
          items = []
        }
        items.push(html)
        sum += height
      }
      if (items.length) pages.push(items)
      // Avoid a nearly empty last page when another block can fit.
      if (pages.length > 1) {
        const last = pages.at(-1)!,
          prior = pages.at(-2)!
        while (prior.length > 1) {
          bucket.innerHTML = [...last, prior.at(-1)!].join('')
          const candidate = Array.from(bucket.children).reduce(
            (v, el) => v + el.getBoundingClientRect().height,
            0,
          )
          bucket.innerHTML = prior.join('')
          const previous = Array.from(bucket.children).reduce(
            (v, el) => v + el.getBoundingClientRect().height,
            0,
          )
          if (candidate >= limit || candidate >= previous) break
          last.unshift(prior.pop()!)
        }
      }
      return pages
    })
    bucket.remove()
    return all
  }, sections)
  const count = batches.flat().length + 3
  const pages: string[] = []
  function add(title: string, content: string, extra = '') {
    const num = pages.length + 1
    pages.push(
      '<section class="sheet ' +
        extra +
        '" id="pg' +
        num +
        '"><header><a href="#pg1"><img src="' +
        mark +
        '">知练</a><span>广东普通专升本　/　汉语言文学</span><b>' +
        title +
        '</b></header><main class="body">' +
        content +
        '</main><footer><a href="#pg1">目录</a><span>050101　·　2027 备考版</span><b>' +
        n(num) +
        '　/　' +
        n(count) +
        '</b></footer></section>',
    )
  }
  let start = 3
  const ranges = batches.map((b) => {
    const at = start
    start += b.length
    return '<a href="#pg' + at + '">' + n(at) + ' – ' + n(start - 1) + '</a>'
  })
  const table = stats
    .map(
      (s, i) =>
        '<tr><td><b>' +
        s.letter +
        '</b>　' +
        s.name +
        '</td><td>' +
        s.points +
        ' 分</td><td>' +
        s.minutes +
        ' 分钟</td><td>' +
        s.count +
        '</td><td>' +
        ranges[i] +
        '</td><td>' +
        ranges[i + 4] +
        '</td></tr>',
    )
    .join('')
  add(
    '复习目录',
    '<div class="cover"><img src="' +
      art +
      '"><small>2027　/　广东省普通专升本</small><h1>汉语言文学<br>四科复习题册</h1><p>历年考点与原创专项　·　共 ' +
      total.length +
      ' 题</p></div>' +
      '<h2>按科目查找</h2><table><thead><tr><th>考试科目</th><th>卷面</th><th>考试时长</th><th>题量</th><th>练习页</th><th>解析页</th></tr></thead><tbody>' +
      table +
      '</tbody></table>' +
      '<h2>如何使用这本题册</h2><p>先做题，再核对解析。点击题号可以在题目与答案之间来回跳转。纸上做错的题，可以在电子版“四科题册”里按编号搜索，例如 H013。</p>' +
      '<p>全册有 ' +
      linked +
      ' 道历年原句复练、回忆改编与考点改编题，另有 ' +
      (total.length - linked) +
      ' 道原创练习。年份与题号指向公开整理材料，未取得官方完整原卷和评分细则。分值、时长为省统考科目设置，本册题量另行安排。</p>' +
      '<div class="cross"><a href="#pg2">第 2 页　两周复习计划</a><a href="#pg' +
      count +
      '">第 ' +
      count +
      ' 页　资料出处与题源说明</a></div>',
    'front',
  )
  const rangesFor = (i: number) =>
    stats
      .map((c) => {
        const group = rangeForDay(c.count, i + 1)
        const a = group[0] + 1,
          b = group.at(-1)! + 1
        return '<td>' + c.letter + String(a).padStart(3, '0') + ' – ' + String(b).padStart(3, '0') + '</td>'
      })
      .join('')
  add(
    '两周复习计划',
    '<h1 class="section-title">先做新题，再回看易错点</h1><p>每天先做前一天的错题，再完成本日四组。每组旁留一行记录仍需复习的编号。英语与中文写作先列提纲，另择一天完成全文。</p>' +
      '<table class="plan"><thead><tr><th>天数</th><th>专业综合课</th><th>大学语文</th><th>英语</th><th>政治理论</th><th>完成</th></tr></thead><tbody>' +
      Array.from(
        { length: 12 },
        (_, i) => '<tr><td>' + n(i + 1) + '</td>' + rangesFor(i) + '<td><i></i></td></tr>',
      ).join('') +
      '<tr><td>13</td><td colspan="4">按科重做错题，默写先遮住答案，简答只看题干复述要点。</td><td><i></i></td></tr>' +
      '<tr><td>14</td><td colspan="4">限时自测，再写一篇全文。记录下次要复习的编号。</td><td><i></i></td></tr></tbody></table>' +
      '<h2>本轮仍需复习</h2><div class="lines"><i></i><i></i><i></i></div>' +
      '<p class="tip">做简答和材料分析时，每一段先提出判断，再引用题中细节解释理由。参考答案只给一种思路，表述不同也可根据要点自评。</p>',
    'intro',
  )
  for (const [s, section] of sections.entries()) {
    for (const items of batches[s]) {
      add(
        (section.answer ? '参考答案' : '练习') + '　/　' + section.name,
        items.join(''),
        section.answer ? 'answers' : 'questions',
      )
    }
  }
  const refs = Object.entries(sources)
    .map(([key, source]) => {
      const q = total.filter((q) => q.source === key)
      const b = meta.find((m) => m.letter.toLowerCase() === key[0])!
      return (
        '<tr><td>' +
        yearOf(key) +
        '</td><td>' +
        b.name +
        '</td><td>' +
        q[0].code +
        ' – ' +
        q.at(-1)!.code +
        '</td><td><a href="' +
        source.url +
        '">' +
        source.name +
        ' ↗</a></td></tr>'
      )
    })
    .join('')
  add(
    '资料出处',
    '<h1 class="section-title">资料出处与题源说明</h1><p>每个来源名称均链接至相应网页。查阅需要联网。招生要求以报考年度省考试院及目标院校的正式目录为准。</p>' +
      '<h2>考试科目依据</h2><div class="links">' +
      policies.map((p) => '<a href="' + p.url + '">' + p.title + ' ↗</a>').join('') +
      '</div>' +
      '<h2>历年题目与考点</h2><table class="ref"><thead><tr><th>年份</th><th>科目</th><th>本册编号</th><th>题源</th></tr></thead><tbody>' +
      refs +
      '</tbody></table>' +
      '<p class="tip">原句复练保留古诗文原句和对应考点。回忆改编依据考后片段，考点改编依据民间整理题重写题干、选项或材料。答案与解析为本册独立编写。历年时政仅供回顾考法。</p>',
    'sources',
  )
  const complete = html.replace('<body></body>', '<body>' + pages.join('') + '</body>')
  writeFileSync('tmp/pdfs/print.html', complete)
  await page.setContent(complete)
  const check = await page.evaluate(async () => {
    await document.fonts.ready
    return Array.from(document.querySelectorAll('main')).flatMap((el, i) => {
      const room = el.getBoundingClientRect().bottom
      const bottom = el.lastElementChild!.getBoundingClientRect().bottom
      return bottom > room + 1 || el.scrollWidth > el.clientWidth + 1
        ? [{ page: i + 1, bottom, room, width: el.scrollWidth - el.clientWidth }]
        : []
    })
  })
  if (check.length) throw new Error('排版溢出 ' + JSON.stringify(check))
  await page.pdf({ path: file, printBackground: true, preferCSSPageSize: true, outline: true, tagged: true })
  console.log({
    file,
    pages: pages.length,
    size: statSync(file).size,
    bySection: batches.map((b) => b.length),
  })
} finally {
  await browser.close()
}
