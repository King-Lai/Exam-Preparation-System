import { expect, test, type Page } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { example } from '../src/bank'
import { restore, freshData } from '../src/model'

const app = pathToFileURL('dist/index.html').href
const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
const click = async (p: Page, name: string | RegExp) => button(p, name).click()
const choose = async (p: Page, n: number) => p.locator('.option').nth(n).click()
const setup = async (p: Page, amount: number) => {
  await click(p, '练习设置')
  await p.getByLabel('题量', { exact: true }).fill(String(amount))
  await click(p, '开始练习')
}
async function exam(p: Page, count = 3, minutes = 5) {
  await click(p, '模拟考试')
  await p.getByLabel('题量', { exact: true }).fill(String(count))
  await p.getByLabel('考试时间', { exact: true }).fill(String(minutes))
  await click(p, '开始考试')
  await click(p, '开始计时')
}
const payload = (data: unknown) => ({
  name: 'questions.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(data)),
})
const assertFits = async (p: Page) => {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  const overflow = await p
    .locator('button:visible')
    .evaluateAll((buttons) =>
      buttons.filter((b) => b.scrollWidth > b.clientWidth + 2).map((b) => b.textContent),
    )
  expect(overflow).toEqual([])
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  // Exercise compatibility with existing v1 learning records and legacy subjects.
  const legacy = freshData()
  await page.addInitScript((backup) => {
    if (location.protocol === 'file:' && !localStorage.getItem('zhilian:learning:v1'))
      localStorage.setItem('zhilian:learning:v1', backup)
  }, JSON.stringify(legacy))
  await page.goto(app)
  await expect(page.locator('h1')).toContainText('计算机基础')
})

test('离线页面加载本地图片，选择、笔记、收藏和刷新续做', async ({ page: p }) => {
  expect(
    await p.evaluate(() => Array.from(document.images).every((i) => i.complete && i.naturalWidth > 0)),
  ).toBe(true)
  await expect(p.locator('.goal-panel')).toHaveCSS('background-image', /data:image/)
  await choose(p, 0)
  await click(p, '收藏')
  await click(p, '写笔记')
  await p.locator('textarea').fill('复习 DRAM 为何需要刷新')
  await click(p, '保存笔记')
  await click(p, '下一题')
  await p.reload()
  await expect(p.locator('.kind')).toHaveText('多选题')
  await click(p, '上一题')
  await expect(p.locator('.chosen')).toContainText('ROM')
  await click(p, '提交答案')
  await expect(p.locator('.scoreline')).toContainText('回答错误')
  await expect(p.locator('.summary-line')).toContainText('0%')
  await click(p, '我的收藏')
  await click(p, '我的笔记')
  await click(p, /复习 DRAM/)
  await expect(p.locator('.saved-note')).toContainText('复习 DRAM')
  await click(p, '取消收藏')
  await click(p, '关闭')
  await click(p, '收藏题目')
  await expect(p.getByText('暂无收藏题目')).toBeVisible()
})

test('错题重练答对后移出，原练习报告仍可回看', async ({ page: p }) => {
  await choose(p, 0)
  await click(p, '提交答案')
  await click(p, '错题本')
  await p.getByRole('searchbox').fill('不存在的题干')
  await click(p, '清空搜索')
  await click(p, /错题重练/)
  await click(p, '确认更换')
  await choose(p, 1)
  await click(p, '提交答案')
  await expect(p.locator('.scoreline')).toContainText('回答正确')
  await click(p, '查看结果')
  await click(p, '确认结束')
  await expect(p.locator('.report-stats')).toContainText('100%')
  await click(p, '错题本')
  await expect(p.getByText('暂无待复习错题')).toBeVisible()
  await click(p, '学习记录')
  await expect(p.locator('.history .row')).toHaveCount(2)
  await click(p, /顺序练习/)
  await click(p, '第 1 题，错误')
  await expect(p.locator('.scoreline')).toContainText('回答错误')
  await click(p, '关闭')
  await click(p, '返回记录')
  await expect(p.locator('.stats')).toContainText('50%')
})

test('键盘操作、多选漏选、判断题及结束练习', async ({ page: p }) => {
  await setup(p, 3)
  await p.keyboard.press('b')
  await click(p, '提交答案')
  await p.keyboard.press('ArrowRight')
  await choose(p, 0)
  await choose(p, 3)
  await click(p, '提交答案')
  await expect(p.locator('.scoreline')).toContainText('回答错误')
  await expect(p.locator('.option.right')).toHaveCount(3)
  await click(p, '下一题')
  await expect(p.locator('.option')).toHaveCount(2)
  await choose(p, 0)
  await click(p, '提交答案')
  await click(p, '结束练习')
  await click(p, '确认结束')
  await expect(p.locator('.report-stats')).toContainText('67%')
  await p.reload()
  await expect(p.locator('.report-stats')).toContainText('67%')
  await click(p, '新建练习')
  await expect(p.getByLabel('起始题号', { exact: true })).toHaveValue('4')
})

test('切换科目、知识点筛选和随机抽题', async ({ page: p }) => {
  await click(p, '练习设置')
  await click(p, /英语基础/)
  await p.getByLabel('知识点', { exact: true }).selectOption('语法')
  await p.getByLabel('题型', { exact: true }).selectOption('判断题')
  await click(p, '随机练习')
  await expect(p.getByLabel('题量', { exact: true })).toHaveValue('1')
  await click(p, '开始练习')
  await expect(p.locator('h1')).toHaveText('英语基础')
  await expect(p.locator('.topic')).toHaveText('语法')
  await expect(p.locator('.option')).toHaveCount(2)
  await expect(p.locator('.grid-numbers button')).toHaveCount(1)
})

test('模考可改选和标记，交卷前隐藏答案，练习进度独立', async ({ page: p }) => {
  await choose(p, 0)
  await exam(p)
  await expect(button(p, '错题本')).toBeDisabled()
  await expect(p.locator('.study-tools')).toHaveCount(0)
  await expect(p.locator('.summary-line')).not.toContainText('正确率')
  await choose(p, 0)
  await click(p, '标记本题')
  await click(p, '下一题')
  await p.reload()
  await click(p, '第 1 题，已答，已标记')
  await expect(p.locator('.chosen')).toHaveCount(1)
  await choose(p, 0)
  await choose(p, 1)
  await expect(p.locator('.explanation')).toHaveCount(0)
  await click(p, '提交试卷')
  await expect(p.getByRole('dialog')).toContainText('未答 2 题')
  await click(p, '继续答题')
  await click(p, '提交试卷')
  await click(p, '确认交卷')
  await expect(p.locator('.report-stats')).toContainText('2未答')
  await click(p, '第 2 题，未答')
  await expect(p.getByText('答案解析')).toBeVisible()
  await click(p, '关闭')
  await click(p, '继续练习')
  await expect(p.locator('.chosen')).toContainText('ROM')
})

test('模拟考试超时自动交卷且不重复计分', async ({ page: p }) => {
  await p.clock.install()
  await exam(p, 2, 1)
  await choose(p, 0)
  await click(p, '提交试卷')
  await p.clock.fastForward(62000)
  await expect(p.locator('h1')).toHaveText('考试报告')
  await expect(p.locator('dialog')).toHaveCount(0)
  await expect(p.locator('.report-body')).toContainText('01:00')
  await p.reload()
  await click(p, '学习记录')
  await expect(p.locator('.history .row')).toHaveCount(1)
  await expect(p.locator('.stats b').first()).toHaveText('1')
})

test('页面关闭期间达到截止时间，重开按原截止时刻交卷', async ({ page: p }) => {
  await exam(p, 2, 1)
  await p.goto('about:blank')
  await p.clock.install({ time: new Date(Date.now() + 65_000) })
  await p.goto(app)
  await expect(p.locator('h1')).toHaveText('考试报告')
  await expect(p.locator('.report-body')).toContainText('01:00')
  await expect(p.locator('.report-stats')).toContainText('2未答')
})

test('模板下载、错误定位、导入题库、备份下载和确认恢复', async ({ page: p }) => {
  await click(p, '练习设置')
  await click(p, '导入题库')
  const template = p.waitForEvent('download')
  await click(p, '下载 JSON')
  const data = JSON.parse(await readFile(await (await template).path(), 'utf8'))
  expect(data).toEqual(example)
  data.questions[0].answer = 'F'
  await p.locator('input[type=file]').setInputFiles(payload(data))
  await expect(p.getByRole('alert')).toContainText('第 1 题')
  data.questions[0].answer = 'C'
  await p.locator('input[type=file]').setInputFiles(payload(data))
  await click(p, '确认导入')
  await click(p, '开始练习')
  await expect(p.locator('h1')).toContainText('我的练习题库')
  await choose(p, 2)
  await click(p, '提交答案')
  await expect(p.locator('.scoreline')).toContainText('回答正确')
  await click(p, '收藏')
  await click(p, '设置')
  const download = p.waitForEvent('download')
  await click(p, '导出备份')
  const backup = await (await download).path()
  expect(restore(await readFile(backup, 'utf8')).stars.length).toBe(1)
  await click(p, '关闭')
  await click(p, '取消收藏')
  await click(p, '设置')
  await p.locator('input[type=file]').setInputFiles(payload({ invalid: true }))
  await expect(p.getByRole('alert')).toBeVisible()
  await p.locator('input[type=file]').setInputFiles(backup)
  await click(p, '确认恢复')
  await p.reload()
  await expect(button(p, '取消收藏')).toBeVisible()
  await expect(p.locator('.scoreline')).toContainText('回答正确')
})

test('练习可暂停，离开练习页不累计时间', async ({ page: p }) => {
  await p.clock.install()
  await p.clock.fastForward(5000)
  await click(p, '暂停练习')
  const before = await p.locator('.paused strong').innerText()
  await p.clock.fastForward(15_000)
  expect(await p.locator('.paused strong').innerText()).toBe(before)
  await click(p, '继续练习')
  await click(p, '我的收藏')
  await p.clock.fastForward(30_000)
  await click(p, '刷题练习')
  await expect(p.locator('aside .timing')).toHaveText(before)
})

for (const width of [320, 390, 768, 861, 1024, 1440]) {
  test('布局和答题卡 ' + width + 'px', async ({ page: p }) => {
    await p.setViewportSize({ width, height: 780 })
    await assertFits(p)
    await click(p, '练习设置')
    await assertFits(p)
    await click(p, '关闭')
    await click(p, '设置')
    await assertFits(p)
    await click(p, '大字')
    await click(p, '保存设置')
    await choose(p, 0)
    await click(p, '提交答案')
    await assertFits(p)
    if (width <= 820) {
      await click(p, /答题卡 1/)
      await expect(p.locator('.mobile-goal')).toContainText('1 / 20')
      await assertFits(p)
    }
    await click(p, '第 2 题，未答')
    await expect(p.locator('.kind')).toHaveText('多选题')
    await click(p, '模拟考试')
    await assertFits(p)
    await click(p, '学习记录')
    await assertFits(p)
  })
}

test('在考试窗口下载并导入 CSV，选中新增题库并完成考试', async ({ page: p }) => {
  await click(p, '模拟考试')
  await click(p, '导入题库')
  const download = p.waitForEvent('download')
  await click(p, '下载 CSV')
  const file = await download
  await p.locator('input[type=file]').setInputFiles({
    name: file.suggestedFilename(),
    mimeType: 'text/csv',
    buffer: await readFile(await file.path()),
  })
  await click(p, '确认导入')
  await expect(button(p, /我的练习题库/)).toHaveAttribute('aria-pressed', 'true')
  await click(p, '开始考试')
  await click(p, '开始计时')
  await expect(p.locator('h1')).toHaveText('我的练习题库')
  await expect(p.locator('.grid-numbers button')).toHaveCount(3)
  await click(p, '提交试卷')
  await click(p, '确认交卷')
  await expect(p.locator('.report-stats')).toContainText('3未答')
})

test('窗口冲突时旧窗口不覆盖新存档', async ({ page: p, context }) => {
  await choose(p, 1)
  const other = await context.newPage()
  await other.goto(app)
  await click(p, '提交答案')
  await expect(other.locator('.storage-warning')).toBeVisible()
  await choose(other, 0)
  await click(other, '提交答案')
  await p.reload()
  await expect(p.locator('.scoreline')).toContainText('回答正确')
  await other.close()
})

test('长文本和类标签内容按纯文本显示，窄屏导入、自测与回看均可用', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 700 })
  await click(p, '练习设置')
  await click(p, '导入题库')
  await assertFits(p)
  const name = '特别长的题库名'.repeat(8)
  const text = '<em>文本</em> ' + 'A'.repeat(160)
  const entry = {
    ...example.questions[0],
    topic: 'B'.repeat(60),
    text,
    options: ['C'.repeat(120), '选项二', '选项三', '选项四'],
  }
  await p.locator('input[type=file]').setInputFiles(payload({ name, questions: [entry] }))
  await click(p, '确认导入')
  await click(p, '开始练习')
  await expect(p.locator('.question-text')).toContainText('<em>文本</em>')
  await expect(p.locator('.question-text em')).toHaveCount(0)
  await assertFits(p)
  await choose(p, 2)
  await click(p, '提交答案')
  await expect(p.locator('.scoreline')).toContainText('回答正确')
  await click(p, '查看结果')
  await click(p, '确认结束')
  await assertFits(p)
  await click(p, '第 1 题，正确')
  await assertFits(p)
})

test('已筛选的顺序练习结束及刷新后按筛选结果继续', async ({ page: p }) => {
  await click(p, '练习设置')
  await p.getByLabel('知识点', { exact: true }).selectOption('数据库基础')
  await p.getByLabel('题型', { exact: true }).selectOption('单选题')
  await p.getByLabel('题量', { exact: true }).fill('2')
  await click(p, '开始练习')
  await choose(p, 1)
  await click(p, '提交答案')
  await click(p, '下一题')
  await choose(p, 0)
  await click(p, '提交答案')
  await click(p, '查看结果')
  await click(p, '确认结束')
  await p.reload()
  await click(p, '新建练习')
  await expect(p.getByLabel('知识点', { exact: true })).toHaveValue('数据库基础')
  await expect(p.getByLabel('题型', { exact: true })).toHaveValue('单选题')
  await expect(p.getByLabel('题量', { exact: true })).toHaveValue('2')
  await expect(p.getByLabel('起始题号', { exact: true })).toHaveValue('3')
  await click(p, '开始练习')
  await expect(p.locator('.question-text')).toContainText('查询结果的排列顺序')
})
