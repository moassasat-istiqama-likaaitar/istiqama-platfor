<template>
  <!-- تحدياتي (البراعم): الواجبات والتقييمات في رحلة كمسار الدروس — ما أنجزته أولاً ثم ما ينتظرني بالترتيب،
       عبر محطات بخلفيات مختلفة (غابة، بحر، صحراء، جبال، واحة) كأنها تحديات في الطريق -->
  <div class="kj">
    <div class="kj__legend">
      <span><i class="pi pi-star-fill" /> أنجزت {{ doneCount }}</span>
      <span><i class="pi pi-flag" /> تنتظرني {{ items.length - doneCount }}</span>
    </div>
    <WindingRoad v-if="items.length" :nodes="roadNodes" :per="4" :lands="['sky', 'sea', 'forest', 'desert', 'mountain', 'oasis']" />
    <div v-if="!items.length" class="empty">لا تحديات الآن. أحسنت!</div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import WindingRoad from '@/components/student/WindingRoad.vue'

const props = defineProps({ items: { type: Array, default: () => [] }, dueText: { type: Function, required: true } })
// الترتيب: ما أنجزته (الأقدم أولاً) ← ما أرسلته وينتظر المعلم ← ما ينتظرني حسب الأجل
const ordered = computed(() => {
  const done = props.items.filter((a) => a.state === 'graded').sort((a, b) => (a.submittedAt || '').localeCompare(b.submittedAt || '')).map((a) => ({ ...a, node: 'done' }))
  const wait = props.items.filter((a) => a.state === 'submitted').map((a) => ({ ...a, node: 'wait' }))
  const todo = props.items.filter((a) => ['todo', 'late'].includes(a.state)).sort((a, b) => a.due.localeCompare(b.due)).map((a, i) => ({ ...a, node: i === 0 ? 'current' : 'next' }))
  return [...done, ...wait, ...todo]
})
const doneCount = computed(() => props.items.filter((a) => ['graded', 'submitted'].includes(a.state)).length)
// محطات الطريق: النجوم للمصحَّح، والأجل أو الحالة تحت كل محطة
const roadNodes = computed(() => ordered.value.map((a) => ({
  key: a.id, to: `/app/activity/${a.id}`, color: a.subject.color, state: a.node,
  icon: a.type === 'quiz' ? 'pi pi-question' : 'pi pi-pencil',
  label: `${a.type === 'quiz' ? 'لعبة أسئلة' : 'واجب'} · ${a.label}`,
  stars: a.node === 'done' ? Math.round((a.score / a.maxScore) * 3) : undefined,
  sub: a.node === 'done' ? '' : a.node === 'wait' ? 'أرسلته، ينتظر معلمي' : props.dueText(a),
  late: a.state === 'late'
})))
</script>

<style scoped>
.kj { display: flex; flex-direction: column; gap: 1rem; }
.kj__legend { display: flex; gap: 0.6rem; flex-wrap: wrap; }
.kj__legend span { background: var(--surface); border-radius: 999px; padding: 0.4rem 1rem; font-weight: 700; display: inline-flex; gap: 0.4rem; align-items: center; box-shadow: var(--shadow); }
.kj__legend .pi-star-fill { color: #ffb400; }
.empty { text-align: center; padding: 2rem; font-weight: 700; }
@media (max-width: 560px) { .node { transform: translateX(calc(var(--x) * 0.5)); } }
</style>
