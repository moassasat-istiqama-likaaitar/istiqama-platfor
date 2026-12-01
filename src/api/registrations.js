import { respond, ApiError, newId } from './client'
import { collection } from '@/mock/collections'
import { persons, assignments, schools, classes, levels, notifications } from '@/mock/db'
import { PERSON_KEYS } from '@/config/personFields'
import { setOwnPassword, markLogin } from './credentials'

/**
 * التسجيل الذاتي: الولي يسجّل نفسه وأبناءه الذين تحت المتوسط، والتلميذ من المتوسط فما فوق يسجّل نفسه.
 * يصل الطلب إدارة المدرسة المختارة (كل مدرائها)، فتقبله (مع اختيار القسم) أو ترفضه بملاحظة.
 * الحساب لا يعمل قبل القبول. أما ما تنشئه الإدارة بنفسها فمفعّل مباشرة كما هو.
 * (لاحقاً: خيار «لا أنتمي لأي مدرسة» للانتفاع بالمحتوى العام)
 */
const regs = collection('registrations2', () => [
  { id: 'rg1', type: 'parent', schoolId: 's1', firstName: 'سعاد', lastName: 'بن يوسف', fatherName: 'محمد', grandfatherName: '', birthDate: '1986-03-12', gender: 'female', ksar: '', clan: '', relation: 'أم', phone: '0661223344', email: '', username: 'souad.by', password: '1234',
    children: [{ firstName: 'هاجر', lastName: 'بن يوسف', fatherName: 'عمر', birthDate: '2018-09-02', gender: 'female', levelId: 'P3' }], status: 'pending', at: new Date(Date.now() - 5 * 36e5).toISOString() },
  { id: 'rg2', type: 'student', schoolId: 's1', firstName: 'أيوب', lastName: 'حمّو', fatherName: 'صالح', grandfatherName: 'بكير', birthDate: '2011-05-20', gender: 'male', ksar: '', clan: '', levelId: 'S2', phone: '', email: '', username: 'ayoub.h', password: '1234', children: [], status: 'pending', at: new Date(Date.now() - 26 * 36e5).toISOString() }
])
// الحسابات المقبولة تُستعاد عند كل تحميل (النموذج يحفظ الأشخاص في الذاكرة؛ الخادم يحفظهم في قاعدة البيانات)
regs.all().filter((r) => r.status === 'approved' && r.created).forEach((r) => {
  r.created.persons.forEach((p) => persons.some((x) => x.id === p.id) || persons.push({ ...p }))
  r.created.assignments.forEach((a) => assignments.some((x) => x.id === a.id) || assignments.push({ ...a }))
})
export const isPrimary = (levelId) => levels.find((l) => l.id === levelId)?.phase === 'primary'
const taken = (u) => persons.some((p) => p.username?.toLowerCase() === u.toLowerCase()) || regs.all().some((r) => r.status === 'pending' && r.username.toLowerCase() === u.toLowerCase())

/** طلب قيد المراجعة بهذا الاسم؟ (لرسالة واضحة عند محاولة الدخول) */
export const pendingByUsername = (u) => regs.all().find((r) => r.status === 'pending' && r.username.toLowerCase() === String(u || '').toLowerCase())

/** POST /api/registrations — بلا تسجيل دخول */
export function submitRegistration(data) {
  return respond(() => {
    const req = ['firstName', 'lastName', 'fatherName', 'birthDate', 'gender', 'schoolId', 'username', 'password']
    if (req.some((k) => !String(data[k] || '').trim())) throw new ApiError('required', 'املأ كل الحقول الإجبارية')
    if (data.password.length < 6) throw new ApiError('weak', 'كلمة المرور 6 أحرف على الأقل')
    if (taken(data.username.trim())) throw new ApiError('duplicate', 'اسم المستخدم مستعمل، اختر غيره')
    if (data.type === 'student' && isPrimary(data.levelId)) throw new ApiError('level', 'تلاميذ الابتدائي يسجّلهم الولي')
    if (data.type === 'student' && !data.levelId) throw new ApiError('required', 'اختر مستواك الدراسي')
    if (data.type === 'parent') {
      if (!data.relation) throw new ApiError('required', 'اختر صلة القرابة')
      if (!data.phone?.trim()) throw new ApiError('required', 'الهاتف إجباري للولي')
      if ((data.children || []).some((c) => !c.firstName?.trim() || !c.birthDate || !c.levelId || !isPrimary(c.levelId))) throw new ApiError('children', 'أكمل بيانات كل ابن (والأبناء المسجَّلون هنا من الابتدائي فقط)')
    }
    const r = regs.insert({ ...data, id: newId('rg'), username: data.username.trim(), status: 'pending', at: new Date().toISOString() })
    // إشعار كل مدراء المدرسة
    assignments.filter((a) => a.role === 'school_manager' && a.schoolId === data.schoolId).forEach((m) => notifications.unshift({ id: newId('n'), personId: m.personId, assignmentId: m.id, type: 'registration', title: 'طلب تسجيل جديد', body: `${data.type === 'parent' ? 'ولي' : 'تلميذ'}: ${data.firstName} ${data.lastName}`, read: false, at: r.at }))
    return { id: r.id }
  }, 500)
}

const view = (r) => ({ ...r, password: undefined, schoolName: schools.find((s) => s.id === r.schoolId)?.name, typeLabel: r.type === 'parent' ? 'ولي' : 'تلميذ', levelName: levels.find((l) => l.id === r.levelId)?.name, children: (r.children || []).map((c) => ({ ...c, levelName: levels.find((l) => l.id === c.levelId)?.name })) })
/** GET /api/registrations?school= — المدير: مدرسته · الإدارة العامة: الكل */
export function listRegistrations(schoolId = null) {
  return respond(() => regs.all().filter((r) => !schoolId || r.schoolId === schoolId).map(view).sort((a, b) => b.at.localeCompare(a.at)))
}
export const pendingCount = (schoolId) => regs.all().filter((r) => r.status === 'pending' && (!schoolId || r.schoolId === schoolId)).length

const newPerson = (d, username = '') => {
  const p = { id: newId('p'), username, email: '', password: '1234', phone: '', status: 'active', generated: !username, ...Object.fromEntries(PERSON_KEYS.filter((k) => d[k] !== undefined && k !== 'status').map((k) => [k, d[k]])) }
  persons.push(p)
  return p
}
/**
 * POST /api/registrations/:id/approve { classId, childClassIds[] } — يُنشأ الحساب مفعّلاً بكلمة المرور التي اختارها صاحبه،
 * ويُسند التلميذ إلى القسم، ويُنشأ الأبناء تلاميذ في أقسامهم ويُربطون بالولي.
 */
export function approveRegistration(id, { classId = null, childClassIds = [] } = {}, actor) {
  return respond(() => {
    const r = regs.find(id)
    if (!r || r.status !== 'pending') throw new ApiError('state', 'الطلب غير موجود أو عولج')
    if (actor.role === 'school_manager' && actor.schoolId !== r.schoolId) throw new ApiError('forbidden', 'طلبات مدرستك فقط')
    const cls = (cid) => classes.find((c) => c.id === cid && c.schoolId === r.schoolId)
    if (r.type === 'student' && !cls(classId)) throw new ApiError('required', 'اختر قسم التلميذ')
    if (r.type === 'parent' && (r.children || []).some((_, i) => !cls(childClassIds[i]))) throw new ApiError('required', 'اختر قسم كل ابن')
    const created = { persons: [], assignments: [] }
    const track = (x, list) => (list.push(x), x)
    const p = track(newPerson(r, r.username), created.persons)
    p.password = r.password
    setOwnPassword(p, r.password)
    markLogin(p.id) // صاحب الحساب اختار كلمة مروره بنفسه: لا ورقة دخول له
    const asg = (a) => assignments.push(track(a, created.assignments))
    if (r.type === 'student') asg({ id: newId('a'), personId: p.id, role: 'student', schoolId: r.schoolId, classId })
    else {
      const kids = (r.children || []).map((c, i) => {
        const k = track(newPerson({ ...c, lastName: c.lastName || r.lastName }), created.persons)
        asg({ id: newId('a'), personId: k.id, role: 'student', schoolId: r.schoolId, classId: childClassIds[i] })
        return k.id
      })
      asg({ id: newId('a'), personId: p.id, role: 'parent', schoolId: r.schoolId, childIds: kids })
    }
    regs.update(id, { status: 'approved', personId: p.id, created, by: actor.name, decidedAt: new Date().toISOString() })
    return { personId: p.id }
  })
}
export function rejectRegistration(id, note, actor) {
  return respond(() => {
    if (!note?.trim()) throw new ApiError('required', 'سبب الرفض إجباري')
    return regs.update(id, { status: 'rejected', note, by: actor.name, decidedAt: new Date().toISOString() })
  })
}
