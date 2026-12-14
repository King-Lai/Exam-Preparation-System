import { bankSchema } from '../bank'
import { meta } from './source'
import { han } from './han'
import { yu } from './yu'
import { eng } from './eng'
import { pol } from './pol'

export const courses = [han, yu, eng, pol].map((questions, i) => {
  const { id, name, letter } = meta[i]
  return bankSchema.parse({
    id,
    name,
    questions: questions.map((q, n) => ({ ...q, code: letter + String(n + 1).padStart(3, '0') })),
  })
})
