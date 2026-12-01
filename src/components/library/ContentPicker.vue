<template>
  <!-- تحديد المحتوى المُبلَّغ عنه بمسار يضيّق الاختيار: السنة ← المادة ← الدرس ← المحتوى -->
  <div class="cp">
    <nav class="cp__crumbs" aria-label="المسار">
      <button v-for="(c, i) in crumbs" :key="i" type="button" :disabled="i === crumbs.length - 1" @click="back(c.step)">{{ c.label }}</button>
    </nav>

    <p class="cp__q">{{ QUESTIONS[step] }}</p>

    <div v-if="step === 'child'" class="cp__grid">
      <button v-for="k in kids" :key="k.id" type="button" class="cp__opt" @click="pickChild(k)"><i class="pi pi-user" /> {{ k.name }}</button>
      <p v-if="!kids.length" class="muted">لا أبناء مرتبطون بحسابك.</p>
    </div>
    <div v-else-if="step === 'level'" class="cp__grid">
      <button v-for="l in levelOpts" :key="l.id" type="button" class="cp__opt" @click="pickLevel(l)">{{ l.name }}</button>
    </div>
    <div v-else-if="step === 'subject'" class="cp__grid">
      <button v-for="s in subjectOpts" :key="s.id" type="button" class="cp__opt" :style="{ '--c': s.color }" @click="pickSubject(s)"><i :class="s.icon || 'pi pi-book'" /> {{ s.name }}</button>
      <p v-if="!subjectOpts.length" class="muted">لا مواد في هذه السنة.</p>
    </div>
    <div v-else-if="step === 'lesson'" class="cp__list">
      <button v-for="l in lessonOpts" :key="l.id" type="button" class="cp__row" @click="pickLesson(l)"><span>{{ l.title }}</span><small class="muted">{{ countFor(l.id) }} محتوى</small></button>
      <p v-if="!lessonOpts.length" class="muted">لا دروس متاحة في هذه المادة.</p>
    </div>
    <div v-else class="cp__grid cp__grid--cards">
      <button v-for="c in contentOpts" :key="c.id" type="button" class="cp__card" :class="{ on: modelValue?.id === c.id }" @click="emit('update:modelValue', c)">
        <i :class="TYPE_ICON[c.type] || 'pi pi-file'" /><b>{{ c.title }}</b><small class="muted">{{ c.typeLabel || '' }}</small>
      </button>
      <p v-if="!contentOpts.length" class="muted">لا محتوى في هذا الدرس.</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { levels, classes, assignments, persons } from '@/mock/db'
import { subjects, lessons } from '@/mock/content'
import { lessonOpenFor } from '@/api/bank'
import * as libraryApi from '@/api/library'

defineProps({ modelValue: { type: Object, default: null } })
const emit = defineEmits(['update:modelValue'])
const auth = useAuthStore()
const TYPE_ICON = { video: 'pi pi-video', pdf: 'pi pi-file-pdf', slides: 'pi pi-desktop', image: 'pi pi-image', audio: 'pi pi-volume-up', link: 'pi pi-link' }
const QUESTIONS = { child: 'عن أي ابن؟', level: 'في أي سنة؟', subject: 'في أي مادة؟', lesson: 'في أي درس؟', content: 'أي محتوى؟ اضغط عليه.' }

// الولي: يبلّغ عمّا يظهر لأبنائه فقط (يختار الابن إن كانوا أكثر من واحد)
const kids = computed(() => {
  if (auth.role !== 'parent') return []
  const raw = assignments.find((a) => a.id === auth.active.id) || auth.active
  return (raw.childIds || []).map((id) => ({ id, name: persons.find((p) => p.id === id)?.firstName || 'ابني', classId: assignments.find((a) => a.personId === id && a.role === 'student')?.classId })).filter((k) => k.classId)
})
const child = ref(null)
// التلميذ (أو ابن الولي): سنته معروفة، ولا يرى إلا الدروس المفتوحة له
const studentClass = computed(() => (auth.role === 'student' ? auth.active.classId || auth.active.class?.id : child.value?.classId || null))
const studentLevel = computed(() => classes.find((c) => c.id === studentClass.value)?.levelId)
// المعلم والمحرر والإدارة يرون كل محتويات المكتبة، فيبلّغون عن أي محتوى فيها
const levelOpts = computed(() => levels)
const step = ref('level')
const level = ref(null)
const subject = ref(null)
const lesson = ref(null)
const all = ref([])
const subjectOpts = computed(() => subjects.filter((s) => s.levelId === level.value?.id))
const lessonOpts = computed(() => lessons.filter((l) => l.subjectId === subject.value?.id && (!studentClass.value || lessonOpenFor(studentClass.value, l))))
const contentOpts = computed(() => all.value.filter((c) => (c.lessonId || c.lesson?.id) === lesson.value?.id))
const countFor = (lid) => all.value.filter((c) => (c.lessonId || c.lesson?.id) === lid).length
const crumbs = computed(() => [
  ...(kids.value.length > 1 ? [{ step: 'child', label: child.value?.name || 'الابن' }] : []),
  ...(studentLevel.value ? [] : [{ step: 'level', label: level.value?.name || 'السنة' }]),
  ...(level.value ? [{ step: 'subject', label: subject.value?.name || 'المادة' }] : []),
  ...(subject.value ? [{ step: 'lesson', label: lesson.value?.title || 'الدرس' }] : []),
  ...(lesson.value ? [{ step: 'content', label: 'المحتوى' }] : [])
])
async function pickLevel(l) {
  level.value = l
  subject.value = lesson.value = null
  emit('update:modelValue', null)
  all.value = await libraryApi.list({ level: l.id })
  step.value = 'subject'
}
function pickSubject(s) { subject.value = s; lesson.value = null; emit('update:modelValue', null); step.value = 'lesson' }
function pickLesson(l) { lesson.value = l; emit('update:modelValue', null); step.value = 'content' }
function pickChild(k) {
  child.value = k
  pickLevel(levels.find((l) => l.id === studentLevel.value))
}
function back(s) {
  if (s === 'child') { child.value = null; level.value = subject.value = lesson.value = null; step.value = 'child'; emit('update:modelValue', null); return }
  step.value = s
  if (s === 'level') { level.value = subject.value = lesson.value = null }
  if (s === 'subject') { subject.value = lesson.value = null }
  if (s === 'lesson') lesson.value = null
  emit('update:modelValue', null)
}
onMounted(() => {
  if (auth.role === 'parent') {
    if (kids.value.length === 1) pickChild(kids.value[0])
    else step.value = 'child'
    return
  }
  if (studentLevel.value) pickLevel(levels.find((l) => l.id === studentLevel.value))
})
</script>

<style scoped>
.cp { border: 1px solid var(--line, #e2e8f0); border-radius: 14px; padding: 0.8rem; display: flex; flex-direction: column; gap: 0.6rem; }
.cp__crumbs { display: flex; flex-wrap: wrap; gap: 0.25rem; }
.cp__crumbs button { border: 0; background: var(--bg, #f1f5f9); border-radius: 999px; padding: 0.2rem 0.7rem; font: inherit; font-size: 0.8rem; cursor: pointer; color: var(--p-primary-color); }
.cp__crumbs button:disabled { color: inherit; font-weight: 700; cursor: default; }
.cp__crumbs button + button::before { content: '‹ '; color: var(--p-text-muted-color); }
.cp__q { margin: 0; font-weight: 700; }
.cp__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr)); gap: 0.45rem; }
.cp__grid--cards { grid-template-columns: repeat(auto-fill, minmax(min(190px, 100%), 1fr)); }
.cp__opt, .cp__row, .cp__card { border: 1px solid var(--line, #e2e8f0); background: var(--surface, #fff); border-radius: 12px; padding: 0.55rem 0.7rem; font: inherit; cursor: pointer; text-align: start; color: inherit; min-width: 0; }
.cp__opt i { color: var(--c, var(--p-primary-color)); }
.cp__opt:hover, .cp__row:hover, .cp__card:hover { border-color: var(--p-primary-color); }
.cp__list { display: flex; flex-direction: column; gap: 0.35rem; max-height: 300px; overflow: auto; }
.cp__row { display: flex; justify-content: space-between; gap: 0.5rem; }
.cp__card { display: flex; flex-direction: column; gap: 0.2rem; }
.cp__card i { color: var(--p-primary-color); font-size: 1.1rem; }
.cp__card b { font-size: 0.88rem; overflow: hidden; text-overflow: ellipsis; }
.cp__card.on { border: 2px solid var(--p-primary-color); background: color-mix(in srgb, var(--p-primary-color) 8%, transparent); }
</style>
