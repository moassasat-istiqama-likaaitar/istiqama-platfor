import { respond } from './client'
import { collection } from '@/mock/collections'
import { contents, activities, subjects } from '@/mock/content'
import { assignments } from '@/mock/db'
import { uploads, linksBy } from './bank'
import { schools, classes } from '@/mock/db'
import { fullName, personOf } from './people'

/**
 * التقدير بالنجوم (1–5): التلميذ يقدّر استفادته من المحتوى، والمعلم يقدّر تصميم المحتوى أو الواجب/التقييم.
 * صف واحد لكل (عنصر، شخص). تُبنى منه تقارير التقديرات للمحرر والإدارة العامة.
 */
const seed = () => {
  const out = []
  const studs = assignments.filter((a) => a.role === 'student').slice(0, 400)
  // بيانات تجريبية: نحو ثلثي المعلمين يقدّرون، بدرجات جهد مختلفة
  const teachers = assignments.filter((a) => a.role === 'teacher').filter((_, i) => i % 3 !== 2)
  const items = [...contents.map((c) => ['content', c.id]), ...activities.map((a) => ['activity', a.id])]
  items.forEach(([kind, id], i) => {
    const n = kind === 'content' ? 4 + (i % 9) : 0
    for (let k = 0; k < n; k++) {
      const s = studs[(i * 13 + k * 7) % studs.length]
      out.push({ id: `${id}:${s.personId}`, itemId: id, kind, personId: s.personId, role: 'student', stars: 2 + ((i + k * 3) % 4), at: new Date(Date.now() - (k + 1) * 36e5 * 7).toISOString() })
    }
    for (let k = 0; k < 1 + (i % 3); k++) {
      const t = teachers[(i * 5 + k) % teachers.length]
      const st = 3 + ((i + k) % 3)
      const criteria = kind === 'content' ? { explain: st, design: Math.max(1, st - ((i + k) % 2)) } : { importance: st }
      out.push({ id: `${id}:${t.personId}`, itemId: id, kind, personId: t.personId, role: 'teacher', stars: kind === 'content' ? (criteria.explain + criteria.design) / 2 : st, criteria, at: new Date(Date.now() - (k + 2) * 864e5).toISOString() })
    }
  })
  return out
}
const ratings = collection('ratings3', seed)

export const myRating = (itemId, personId) => ratings.find(`${itemId}:${personId}`)?.stars || 0
/** معايير تقدير المعلم المحفوظة (محتوى: explain/design · تقييم: importance) */
export const myCriteria = (itemId, personId) => ratings.find(`${itemId}:${personId}`)?.criteria || null
/** POST /api/ratings { itemId, kind, stars } */
/** stars رقم (التلميذ: الاستفادة) أو كائن معايير (المعلم) — النجوم = متوسط المعايير */
export function setRatingSync(itemId, kind, personId, role, value) {
  const id = `${itemId}:${personId}`
  const criteria = typeof value === 'object' ? value : null
  const stars = criteria ? Math.round((Object.values(criteria).reduce((a, b) => a + b, 0) / Object.values(criteria).length) * 10) / 10 : value
  const row = { id, itemId, kind, personId, role, stars, criteria, at: new Date().toISOString() }
  return ratings.find(id) ? ratings.update(id, row) : ratings.insert(row)
}
export function rate(itemId, kind, personId, role, stars) {
  return respond(() => setRatingSync(itemId, kind, personId, role, stars), 100)
}

const itemMeta = (kind, id) => {
  if (kind === 'content') {
    const c = contents.find((x) => x.id === id) || uploads().find(id)
    return c && { title: c.title, subject: subjects.find((s) => s.id === c.subjectId)?.name, levelId: c.levelId, authorId: c.authorId, authorName: c.authorName }
  }
  const a = activities.find((x) => x.id === id)
  return a && { title: a.title, subject: subjects.find((s) => s.id === a.subjectId)?.name, levelId: a.levelId, authorId: a.authorId, authorName: a.authorName }
}
const avg = (xs) => (xs.length ? Math.round((xs.reduce((n, r) => n + r.stars, 0) / xs.length) * 10) / 10 : null)

/** GET /api/reports/ratings?levels= — تقرير التقديرات (المحرر: مستوياته · الإدارة العامة: الكل) */
export function ratingsReport({ levelIds = null } = {}) {
  return respond(() => {
    const by = {}
    ratings.all().forEach((r) => ((by[`${r.kind}|${r.itemId}`] ||= []).push(r)))
    const rows = Object.entries(by).map(([k, rs]) => {
      const [kind, id] = k.split('|')
      const m = itemMeta(kind, id)
      if (!m || (levelIds && !levelIds.includes(m.levelId))) return null
      const st = rs.filter((r) => r.role === 'student'), te = rs.filter((r) => r.role === 'teacher')
      const crit = (k) => { const xs = te.filter((r) => r.criteria?.[k]); return xs.length ? Math.round((xs.reduce((n, r) => n + r.criteria[k], 0) / xs.length) * 10) / 10 : null }
      return { id, kind, kindLabel: kind === 'content' ? 'محتوى' : 'واجب / تقييم', ...m, students: avg(st), studentsCount: st.length, teachers: avg(te), teachersCount: te.length, explain: crit('explain'), design: crit('design'), importance: crit('importance'), overall: avg(rs) }
    }).filter(Boolean)
    const all = ratings.all().filter((r) => rows.some((x) => x.id === r.itemId))
    return {
      totals: { items: rows.length, ratings: all.length, students: avg(all.filter((r) => r.role === 'student')), teachers: avg(all.filter((r) => r.role === 'teacher')) },
      rows: rows.sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0)),
      low: rows.filter((r) => r.overall !== null && r.overall < 3).sort((a, b) => a.overall - b.overall).slice(0, 10)
    }
  })
}

/**
 * GET /api/reports/raters?levels= — جهد المعلمين في التقدير (المحرر: معلمو مستوياته · الإدارة العامة: الكل):
 * عدد التقديرات، توزيعها (محتوى / تقييمات)، نسبة التغطية = ما قدّره مما أدرجه في أقسامه، المواد، وآخر تقدير.
 * (بلا حكم على «جودة» التقدير)
 */
export function ratersReport({ levelIds = null } = {}) {
  return respond(() => {
    const byPerson = {}
    ratings.all().filter((r) => r.role === 'teacher').forEach((r) => (byPerson[r.personId] ||= []).push(r))
    const teachers = assignments.filter((a) => a.role === 'teacher')
    const seen = new Set()
    const rows = teachers.filter((a) => !seen.has(a.personId) && seen.add(a.personId)).map((a) => {
      const lv = classes.filter((c) => (a.classIds || []).includes(c.id)).map((c) => c.levelId)
      if (levelIds && !lv.some((l) => levelIds.includes(l))) return null
      const rs = byPerson[a.personId] || []
      const linked = new Set(linksBy(a.personId).map((l) => l.itemId))
      const ratedLinked = [...linked].filter((id) => rs.some((r) => r.itemId === id)).length
      const subjectsRated = [...new Set(rs.map((r) => itemMeta(r.kind, r.itemId)?.subject).filter(Boolean))]
      const last = rs.map((r) => r.at).sort().pop() || null
      return {
        id: a.personId, name: fullName(personOf(a.personId)), school: schools.find((s) => s.id === a.schoolId)?.short || schools.find((s) => s.id === a.schoolId)?.name,
        total: rs.length, contents: rs.filter((r) => r.kind === 'content').length, activities: rs.filter((r) => r.kind === 'activity').length,
        linked: linked.size, coverage: linked.size ? Math.round((ratedLinked / linked.size) * 100) : null,
        subjects: subjectsRated.join('، ') || '—', lastAt: last, lastDays: last ? Math.floor((Date.now() - new Date(last)) / 864e5) : null
      }
    }).filter(Boolean).sort((x, y) => y.total - x.total)
    const active = rows.filter((r) => r.total > 0)
    return { totals: { teachers: rows.length, raters: active.length, ratings: rows.reduce((n, r) => n + r.total, 0), share: rows.length ? Math.round((active.length / rows.length) * 100) : 0 }, rows }
  })
}
