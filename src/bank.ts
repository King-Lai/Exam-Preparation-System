import { z } from 'zod'

export const types = [
  '单选题',
  '多选题',
  '判断题',
  '默写题',
  '填空题',
  '简答题',
  '断句题',
  '翻译题',
  '材料题',
  '写作题',
] as const
export function isTyped(q: { type: string }) {
  return !['单选题', '多选题', '判断题'].includes(q.type)
}
export function selfCheck(q: { type: string }) {
  return isTyped(q) && !['默写题', '填空题'].includes(q.type)
}
export function normalize(value: string) {
  return value
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\s，。！“”‘’、《》:：,.!?；;?"'（）()]/gu, '')
}
export const isCorrect = (entry: { pick: string; rating?: boolean }, q: Question) => {
  if (selfCheck(q)) return entry.rating === true
  if (isTyped(q))
    return !!normalize(entry.pick) && q.answer.split('|').some((v) => normalize(v) === normalize(entry.pick))
  return entry.pick === q.answer
}
export const levels = ['简单', '中等', '困难'] as const
export const letters = 'ABCDEFGH'
const title = z.string().trim().min(1).max(60)
const option = z.string().trim().min(1).max(1500)

export const questionSchema = z
  .object({
    type: z.enum(types),
    topic: title,
    difficulty: z.enum(levels),
    text: z.string().trim().min(1).max(6000),
    options: z.array(option).max(8),
    answer: z.string().trim().min(1).max(6000),
    code: z
      .string()
      .regex(/^[HYEP]\d{3}$/)
      .optional(),
    source: z
      .string()
      .regex(/^[hyep]\d{2}$/)
      .optional(),
    number: z.number().int().positive().optional(),
    form: z.enum(['考点改编', '原句复练', '回忆改编', '原创专项']).optional(),
    explanation: z.string().trim().min(1).max(6000),
  })
  .superRefine((q, ctx) => {
    const problem = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (isTyped(q)) {
      if (q.options.length) problem('文字题的选项数组应为空')
      return
    }
    if (q.options.length < 2) problem('请给出至少两个选项')
    if (!/^[a-hA-H]{1,8}$/.test(q.answer)) problem('答案应使用选项字母')
    q.answer = [...q.answer.toUpperCase()].sort().join('')
    if (new Set(q.options).size !== q.options.length) problem('选项不能重复')
    if (
      new Set(q.answer).size !== q.answer.length ||
      [...q.answer].some((a) => letters.indexOf(a) >= q.options.length)
    ) {
      problem('答案有重复或超出选项范围')
    }
    if (
      q.type === '判断题' &&
      (q.options.length !== 2 || q.options[0] !== '正确' || q.options[1] !== '错误')
    ) {
      problem('判断题的选项须依次为“正确”和“错误”')
    }
    if (q.type === '多选题' ? q.answer.length < 2 : q.answer.length !== 1) {
      problem(q.type === '多选题' ? '多选题至少需要两个正确选项' : '只能有一个正确选项')
    }
  })
export type Question = z.infer<typeof questionSchema>
export const bankSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,55}$/),
  name: title,
  questions: z.array(questionSchema).min(1).max(2000),
})
export type Bank = z.infer<typeof bankSchema>

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('JSON 格式不正确，请检查引号、括号和逗号。')
  }
}

export function importBank(text: string, existing: Bank[]): Bank {
  const content = parseJson(text)
  const result = bankSchema.omit({ id: true }).safeParse(content)
  if (!result.success) {
    const issue = result.error.issues[0]
    const [field, index, name] = issue.path
    const hints: Record<string, string> = {
      type: '题型请填写单选题、多选题或判断题',
      topic: '请填写知识点，最多 60 字',
      difficulty: '难度请填写简单、中等或困难',
      text: '请填写题干，最多 6000 字',
      options: '请提供 2 至 8 个非空选项，每项最多 1500 字',
      answer: '请用选项字母填写答案，如 A 或 AB',
      explanation: '请填写解析，最多 6000 字',
    }
    if (typeof index === 'number')
      throw new Error('第 ' + (index + 1) + ' 题有误，' + (hints[String(name)] ?? issue.message))
    throw new Error(
      field === 'name'
        ? '请填写题库名称，最多 60 字。'
        : '请按模板提供 questions 数组，每个题库限 1 至 2000 题。',
    )
  }
  if (existing.some((bank) => bank.name === result.data.name))
    throw new Error('已有同名题库，请修改题库名称后重试。')
  const seen = new Map<string, number>()
  result.data.questions.forEach((q, index) => {
    const previous = seen.get(q.text)
    if (previous !== undefined)
      throw new Error('第 ' + (index + 1) + ' 题与第 ' + (previous + 1) + ' 题的题干重复。')
    seen.set(q.text, index)
  })
  // Imported data cannot claim the editorial provenance of the bundled exercise book.
  const questions = result.data.questions.map(
    ({ type, topic, difficulty, text, options, answer, explanation }) => ({
      type,
      topic,
      difficulty,
      text,
      options,
      answer,
      explanation,
    }),
  )
  return { ...result.data, questions, id: 'custom-' + crypto.randomUUID() }
}

export const example = {
  name: '我的练习题库',
  questions: [
    {
      type: '单选题',
      topic: '基础运算',
      difficulty: '简单',
      text: '3 × (4 + 2) 的结果是多少？',
      options: ['12', '14', '18', '24'],
      answer: 'C',
      explanation: '先计算括号内的 4 + 2 = 6，再计算 3 × 6 = 18。',
    },
    {
      type: '多选题',
      topic: '数的性质',
      difficulty: '中等',
      text: '下列哪些数是质数？',
      options: ['2', '9', '13', '21'],
      answer: 'AC',
      explanation: '2 和 13 都恰有两个正因数。9 是 3 的平方，21 等于 3 × 7。',
    },
    {
      type: '判断题',
      topic: '几何',
      difficulty: '简单',
      text: '所有矩形的四条边都等长。',
      options: ['正确', '错误'],
      answer: 'B',
      explanation: '矩形要求四个角均为直角，相邻的两条边可以不等长。',
    },
  ],
}
