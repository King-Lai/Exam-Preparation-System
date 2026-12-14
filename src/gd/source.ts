export const policies = [
  {
    title: '广东省 2027 年普通高等学校专升本招生工作规定',
    url: 'https://xxgk.gzist.edu.cn/info/2020/4448.htm',
  },
  {
    title: '招生规定附件 4、5 · 050101 汉语言文学',
    url: 'https://zhaosheng.szpu.edu.cn/UploadFiles/news/2027/guangdongsheng2027nianputonggaodengxuexiaozhuanshengbenzhaoshenggongzuoguidingfujian.pdf#page=5',
  },
  { title: '广州理工学院 2027 年普通专升本拟招生专业表', url: 'https://zsb.gzist.edu.cn/info/1348/3081.htm' },
]
const aipta = (id: number) => ({
  name: '爱真题 · 民间整理',
  url: 'https://www.aipta.com/article/' + id + '.html',
})
const sohu25 = { name: '华师科教 · 考生回忆截图', url: 'https://m.sohu.com/a/885717325_121119423/' }
export const sources: Record<string, { name: string; url: string }> = {
  h26: { name: '专业课考后回忆汇编', url: 'https://www.sjds.net/a/471092.html' },
  y25: sohu25,
  y23: aipta(8090),
  y22: aipta(8089),
  y21: aipta(2647),
  p25: sohu25,
  p24: aipta(9889),
  p23: aipta(8232),
  p22: aipta(8231),
  p21: aipta(8230),
  e23: aipta(8518),
  e22: aipta(8517),
  e21: aipta(8516),
}
export const extraSources = [
  { title: '2023 汉语言文学学科基础 · 考后回忆说明', url: 'https://www.sohu.com/a/668087276_121435894' },
  { title: '2026 汉语言文学学科基础 · 回忆片段说明', url: 'https://www.sohu.com/a/1003147631_121124004' },
  { title: '广东普通专升本历年资料索引 · 爱真题', url: 'https://www.aipta.com/zt/zsb/gd/' },
]
export const meta = [
  { id: 'gd-han', letter: 'H', name: '汉语言文学学科基础', role: '专业综合课', minutes: 150, points: 200 },
  { id: 'gd-yu', letter: 'Y', name: '大学语文', role: '专业基础课', minutes: 120, points: 100 },
  { id: 'gd-eng', letter: 'E', name: '英语', role: '公共课', minutes: 120, points: 100 },
  { id: 'gd-pol', letter: 'P', name: '政治理论', role: '公共课', minutes: 120, points: 100 },
]
export const yearOf = (source?: string) => (source ? '20' + source.slice(1) : '')
export function rangeForDay(count: number, day: number) {
  const first = Math.floor((count * (day - 1)) / 12)
  const last = Math.floor((count * day) / 12)
  return Array.from({ length: last - first }, (_, i) => first + i)
}
