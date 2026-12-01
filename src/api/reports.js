import { addTicketFromReport } from './support'
import { respond, newId, ApiError } from './client'
import { reports } from '@/mock/db'

/** GET /api/reports/mine → بلاغات ومقترحات الشخص */
export function listMine(personId) {
  return respond(() => reports.filter((r) => r.personId === personId).sort((a, b) => b.at.localeCompare(a.at)))
}

/** POST /api/reports  { type, title, description, assignmentId } → report */
/** POST /api/reports — البلاغ يصل جهته مباشرة (تقني ← الدعم، محتوى ← المحرر، مقترح أو انشغال ← الإدارة العامة) */
export function create(personId, assignmentId, { type, kind, title, description, contentId = null, contentPath = '' }) {
  return respond(() => {
    if (!type || !title?.trim() || !description?.trim()) throw new ApiError('required', 'املأ كل الحقول المطلوبة')
    if (type === 'content' && !contentId) throw new ApiError('required', 'حدّد المحتوى المقصود')
    if (type === 'suggestion' && !['suggestion', 'concern'].includes(kind)) throw new ApiError('required', 'اختر: مقترح أم انشغال')
    const r = { id: newId('r'), personId, assignmentId, type, kind: type === 'suggestion' ? kind : null, contentId, contentPath, title: title.trim(), description: description.trim(), status: 'new', at: new Date().toISOString() }
    reports.push(r)
    addTicketFromReport(r)
    return r
  }, 400)
}
