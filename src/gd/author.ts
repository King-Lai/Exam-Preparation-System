import { type Question } from '../bank'
import { sources } from './source'

export function chapter(topic: string, source?: string) {
  if (source && !sources[source]) throw new Error('来源缺失 ' + source)
  return function item(
    text: string,
    format: string[] | Question['type'],
    answer: string,
    explanation: string,
    number?: number,
    form?: Question['form'],
  ): Question {
    if (Boolean(source) !== Boolean(number)) throw new Error('题号和来源不匹配 ' + text)
    const type = Array.isArray(format) ? (answer.length > 1 ? '多选题' : '单选题') : format
    return {
      type,
      topic,
      text,
      options: Array.isArray(format) ? format : [],
      answer,
      explanation,
      difficulty: ['材料题', '断句题', '写作题'].includes(type)
        ? '困难'
        : ['单选题', '默写题'].includes(type)
          ? '简单'
          : '中等',
      source,
      number,
      form:
        form ??
        (source ? (source.endsWith('26') || source.endsWith('25') ? '回忆改编' : '考点改编') : '原创专项'),
    }
  }
}
