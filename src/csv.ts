import Papa from 'papaparse'
import { example, importBank, letters, type Bank } from './bank'

const columns = [
  '题库名称',
  '题型',
  '知识点',
  '难度',
  '题干',
  ...[...letters].map((l) => '选项' + l),
  '答案',
  '解析',
]

export function csvExample() {
  const rows = example.questions.map((q) => [
    example.name,
    q.type,
    q.topic,
    q.difficulty,
    q.text,
    ...[...letters].map((_, i) => q.options[i] ?? ''),
    q.answer,
    q.explanation,
  ])
  return '\uFEFF' + Papa.unparse([columns, ...rows], { escapeFormulae: true })
}

export function importCsv(text: string, banks: Bank[]) {
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), {
    skipEmptyLines: 'greedy',
    delimitersToGuess: [',', ';', '\t'],
  })
  const [header, ...rows] = result.data
  if (
    result.errors.length ||
    !header ||
    header.length !== columns.length ||
    columns.some((s, i) => header[i].trim() !== s)
  ) {
    throw new Error('CSV 表头或格式不匹配，请使用模板并保留所有列，以 UTF-8 编码保存。')
  }
  if (!rows.length || rows.length > 2000) throw new Error('每个 CSV 题库限 1 至 2000 题。')
  const name = rows[0][0].trim()
  const questions = rows.map((row, i) => {
    if (row.length !== columns.length)
      throw new Error('第 ' + (i + 1) + ' 题的列数不对，请保留模板中的空列。')
    const [bank, type, topic, difficulty, body, ...rest] = row.map((cell) => cell.trim())
    if (bank && bank !== name) throw new Error('第 ' + (i + 1) + ' 题的题库名称与首题不一致。')
    const options = rest.slice(0, 8)
    while (options.length && !options.at(-1)) options.pop()
    if (!options.length && type === '判断题') options.push('正确', '错误')
    let answer = rest[8].replace(/[\s,，、]/g, '').toUpperCase()
    if (type === '判断题' && ['正确', '错误'].includes(answer)) answer = answer === '正确' ? 'A' : 'B'
    return { type, topic, difficulty, text: body, options, answer, explanation: rest[9] }
  })
  return importBank(JSON.stringify({ name, questions }), banks)
}
