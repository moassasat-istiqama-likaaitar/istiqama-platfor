import { respond, ApiError, newId } from './client'
import { collection } from '@/mock/collections'
import { classes, assignments } from '@/mock/db'
import { lessons, subjects } from '@/mock/content'
import { classContentItems, classActivityItems, lessonOpenFor } from './bank'
import { fullName, personOf } from './people'

/**
 * نقاش الدرس داخل القسم: تعليقات التلاميذ يراها كل القسم، ويردّ عليها المعلم (والمحرر)،
 * ويساعد التلاميذ بعضهم بعضاً. المدير يطّلع للقراءة فقط.
 */
const seed = () => {
  const out = []
  classes.slice(0, 40).forEach((c, ci) => {
    lessons.filter((l) => subjects.find((s) => s.id === l.subjectId)?.levelId === c.levelId).slice(0, 3).forEach((l, li) => {
      const studs = assignments.filter((a) => a.role === 'student' && a.classId === c.id)
      if (!studs.length) return
      const s1 = studs[(ci + li) % studs.length]
      const q = { id: `dc-${c.id}-${l.id}`, classId: c.id, lessonId: l.id, authorId: s1.personId, author: personOf(s1.personId)?.firstName || 'تلميذ', role: 'student', body: 'لم أفهم الجزء الأخير من الدرس، هل يمكن شرحه بمثال؟', at: new Date(Date.now() - (li + 1) * 7 * 36e5).toISOString(), replyTo: null }
      out.push(q)
      if (li % 2 === 0 && studs[1]) out.push({ id: `${q.id}-r`, classId: c.id, lessonId: l.id, authorId: studs[1].personId, author: personOf(studs[1].personId)?.firstName || 'تلميذ', role: 'student', body: 'المثال في الفيديو عند الدقيقة الثالثة يوضّحه.', at: new Date(Date.now() - (li + 1) * 5 * 36e5).toISOString(), replyTo: q.id })
    })
  })
  return out
}
const comments = collection('classDiscussion', seed)

const sortTree = (rows) => {
  const roots = rows.filter((r) => !r.replyTo).sort((a, b) => b.at.localeCompare(a.at))
  return roots.map((r) => ({ ...r, replies: rows.filter((x) => x.replyTo === r.id).sort((a, b) => a.at.localeCompare(b.at)) }))
}
/** نقاش درس في قسم (كما يراه كل القسم) */
export function lessonThreadSync(classId, lessonId) {
  return sortTree(comments.all().filter((c) => c.classId === classId && c.lessonId === lessonId))
}
export function lessonThread(classId, lessonId) {
  return respond(() => lessonThreadSync(classId, lessonId))
}
export function insertCommentSync(c) {
  return comments.insert({ id: newId('dc'), at: new Date().toISOString(), ...c })
}
/** POST /api/classes/:cid/lessons/:lid/comments { body, replyTo } — المدير لا يكتب (قراءة فقط) */
export function postComment(classId, lessonId, person, role, body, replyTo = null) {
  return respond(() => {
    if (!['student', 'teacher', 'editor'].includes(role)) throw new ApiError('forbidden', 'الاطلاع فقط: لا يمكنك الكتابة في نقاش القسم')
    if (!body?.trim()) throw new ApiError('required', 'اكتب تعليقك')
    const c = { id: newId('dc'), classId, lessonId, authorId: person.id, author: role === 'student' ? person.firstName : `${role === 'editor' ? 'المحرر' : 'المعلم'} ${person.firstName}`, role, body: body.trim(), at: new Date().toISOString(), replyTo }
    comments.insert(c)
    return c
  })
}

/**
 * GET /api/classes/:id/preview — القسم كما يراه التلميذ (للمعلم والمحرر والمدير):
 * الدروس المفتوحة للقسم مادةً مادة، ومحتوى كل درس وواجباته وتقييماته، وعدد تعليقاته وآخرها.
 */
export function classPreview(classId) {
  return respond(() => {
    const c = classes.find((x) => x.id === classId)
    if (!c) throw new ApiError('not_found', 'القسم غير موجود')
    const items = classContentItems(classId), acts = classActivityItems(classId)
    const all = comments.all().filter((x) => x.classId === classId)
    const subs = subjects.filter((s) => s.levelId === c.levelId).map((s) => {
      const ls = lessons.filter((l) => l.subjectId === s.id).filter((l) => lessonOpenFor(classId, l)).map((l) => {
        const th = all.filter((x) => x.lessonId === l.id)
        const last = th.sort((a, b) => b.at.localeCompare(a.at))[0]
        const unanswered = th.filter((x) => !x.replyTo && x.role === 'student' && !th.some((r) => r.replyTo === x.id && r.role !== 'student')).length
        return { id: l.id, title: l.title, axis: l.axis, contents: items.filter((i) => i.lessonId === l.id), activities: acts.filter((a) => a.lessonId === l.id), comments: th.length, unanswered, lastAt: last?.at || null }
      })
      return { id: s.id, name: s.name, color: s.color, icon: s.icon, lessons: ls }
    }).filter((s) => s.lessons.length)
    return { id: c.id, name: c.name, schoolId: c.schoolId, levelId: c.levelId, subjects: subs }
  })
}
export const authorName = (id) => fullName(personOf(id))
