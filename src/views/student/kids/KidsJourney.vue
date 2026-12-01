<template>
  <!-- تحدياتي (البراعم): الواجبات والتقييمات في رحلة كمسار الدروس — ما أنجزته أولاً ثم ما ينتظرني بالترتيب،
       عبر محطات بخلفيات مختلفة (غابة، بحر، صحراء، جبال، واحة) كأنها تحديات في الطريق -->
  <div class="kj">
    <div class="kj__legend">
      <span><i class="pi pi-star-fill" /> أنجزت {{ doneCount }}</span>
      <span><i class="pi pi-flag" /> تنتظرني {{ items.length - doneCount }}</span>
    </div>
    <section v-for="(st, si) in stages" :key="si" class="stage" :class="`stage--${st.land.key}`">
      <svg class="stage__art" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true" v-html="st.land.art" />
      <div class="stage__title"><span>{{ st.land.icon }}</span>{{ st.land.name }}</div>
      <div class="path">
        <div v-for="(a, i) in st.items" :key="a.id" class="node" :class="`node--${a.node}`" :style="{ '--x': offset(si * 4 + i), '--c': a.subject.color }">
          <RouterLink :to="`/app/activity/${a.id}`" class="node__btn" :aria-label="a.label">
            <i v-if="a.node === 'done'" class="pi pi-star-fill" />
            <i v-else-if="a.node === 'wait'" class="pi pi-hourglass" />
            <i v-else :class="a.type === 'quiz' ? 'pi pi-question' : 'pi pi-pencil'" />
          </RouterLink>
          <span class="node__name">{{ a.type === 'quiz' ? 'لعبة أسئلة' : 'واجب' }} · {{ a.label }}</span>
          <span v-if="a.node === 'done'" class="node__stars"><i v-for="n in 3" :key="n" class="pi" :class="n <= Math.round((a.score / a.maxScore) * 3) ? 'pi-star-fill' : 'pi-star'" /></span>
          <span v-else-if="a.node === 'wait'" class="node__tag">أرسلته، ينتظر معلمي</span>
          <span v-else class="node__tag" :class="{ late: a.state === 'late' }">{{ dueText(a) }}</span>
        </div>
      </div>
    </section>
    <div v-if="items.length" class="finish"><i class="pi pi-trophy" /><small>نهاية الرحلة</small></div>
    <div v-else class="empty">لا تحديات الآن. أحسنت!</div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ items: { type: Array, default: () => [] }, dueText: { type: Function, required: true } })
// محطات الرحلة: رسوم أصلية بسيطة تتبدّل مع التقدّم
const LANDS = [
  { key: 'forest', name: 'الغابة', icon: '🌳', art: '<path d="M0 120 L0 80 Q50 60 100 80 T200 75 T300 82 T400 70 L400 120Z" fill="#9bd18b"/><g fill="#4f9d58"><path d="M40 85 l14-40 14 40z"/><path d="M330 80 l12-34 12 34z"/><path d="M360 86 l10-28 10 28z"/></g>' },
  { key: 'sea', name: 'البحر', icon: '🌊', art: '<path d="M0 120 L0 70 Q40 55 80 70 T160 70 T240 70 T320 70 T400 66 L400 120Z" fill="#7cc6ef"/><path d="M0 92 Q40 80 80 92 T160 92 T240 92 T320 92 T400 90" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/><path d="M300 40 l25 0 -12 16z" fill="#fff" opacity=".9"/>' },
  { key: 'desert', name: 'الصحراء', icon: '🏜️', art: '<path d="M0 120 L0 85 Q80 50 160 82 T320 78 T400 84 L400 120Z" fill="#f3cf86"/><circle cx="350" cy="30" r="16" fill="#ffb627"/><path d="M60 88 v-22 m0 8 h-8 v-8 m8 4 h7 v-10" stroke="#5f9e55" stroke-width="5" fill="none" stroke-linecap="round"/>' },
  { key: 'mountain', name: 'الجبال', icon: '⛰️', art: '<path d="M0 120 L70 50 L120 95 L190 30 L270 100 L330 55 L400 95 L400 120Z" fill="#a9b6c8"/><path d="M190 30 l-14 16 h28z M70 50 l-10 11 h20z" fill="#fff"/>' },
  { key: 'oasis', name: 'الواحة', icon: '🌴', art: '<path d="M0 120 L0 88 Q100 70 200 86 T400 84 L400 120Z" fill="#e9d79a"/><ellipse cx="200" cy="96" rx="60" ry="9" fill="#5cc3d6"/><path d="M120 92 q2-30 6-40 m-6 2 q-14-6-22 4 m22-4 q14-6 22 4 m-16-2 q-10 10-8 18 m10-18 q10 10 8 18" stroke="#3f8a4a" stroke-width="4" fill="none" stroke-linecap="round"/>' }
]
// الترتيب: ما أنجزته (الأقدم أولاً) ← ما أرسلته وينتظر المعلم ← ما ينتظرني حسب الأجل
const ordered = computed(() => {
  const done = props.items.filter((a) => a.state === 'graded').sort((a, b) => (a.submittedAt || '').localeCompare(b.submittedAt || '')).map((a) => ({ ...a, node: 'done' }))
  const wait = props.items.filter((a) => a.state === 'submitted').map((a) => ({ ...a, node: 'wait' }))
  const todo = props.items.filter((a) => ['todo', 'late'].includes(a.state)).sort((a, b) => a.due.localeCompare(b.due)).map((a, i) => ({ ...a, node: i === 0 ? 'current' : 'next' }))
  return [...done, ...wait, ...todo]
})
const doneCount = computed(() => props.items.filter((a) => ['graded', 'submitted'].includes(a.state)).length)
const stages = computed(() => {
  const out = []
  for (let i = 0; i < ordered.value.length; i += 4) out.push({ land: LANDS[(i / 4) % LANDS.length], items: ordered.value.slice(i, i + 4) })
  return out
})
const offset = (i) => ['0px', '70px', '0px', '-70px'][i % 4]
</script>

<style scoped>
.kj { display: flex; flex-direction: column; gap: 1rem; }
.kj__legend { display: flex; gap: 0.6rem; flex-wrap: wrap; }
.kj__legend span { background: var(--surface); border-radius: 999px; padding: 0.4rem 1rem; font-weight: 700; display: inline-flex; gap: 0.4rem; align-items: center; box-shadow: var(--shadow); }
.kj__legend .pi-star-fill { color: #ffb400; }
.stage { position: relative; border-radius: 32px; padding: 1.1rem 1rem 5.5rem; overflow: hidden; box-shadow: var(--shadow); }
.stage--forest { background: linear-gradient(#e3f6dc, #cdeec2); }
.stage--sea { background: linear-gradient(#e0f3fd, #c4e7fa); }
.stage--desert { background: linear-gradient(#fff4dc, #fbe5b4); }
.stage--mountain { background: linear-gradient(#eef2f8, #dde4ee); }
.stage--oasis { background: linear-gradient(#fdf6dd, #f3ebc4); }
.stage__art { position: absolute; inset-inline: 0; bottom: 0; width: 100%; height: 110px; }
.stage__title { position: relative; display: flex; align-items: center; gap: 0.5rem; font-family: var(--font-display); font-size: 1.3rem; font-weight: 700; margin-bottom: 0.9rem; }
.stage__title span { font-size: 1.6rem; }
.path { position: relative; display: flex; flex-direction: column; align-items: center; gap: 1.1rem; }
.node { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; transform: translateX(var(--x)); max-width: 230px; text-align: center; }
.node__btn { display: grid; place-items: center; width: 80px; height: 80px; border-radius: 50%; text-decoration: none; background: #fff; color: var(--c); border: 5px solid #fff; box-shadow: 0 7px 0 color-mix(in srgb, var(--c) 30%, #ccc); }
.node__btn i { font-size: 1.8rem; }
.node--done .node__btn { background: #ffc93c; color: #fff; box-shadow: 0 7px 0 #d99a00; }
.node--wait .node__btn { background: #b9d7ff; color: #fff; box-shadow: 0 7px 0 #7aa7e0; }
.node--current .node__btn { background: var(--c); color: #fff; box-shadow: 0 7px 0 color-mix(in srgb, var(--c) 60%, #000); animation: pulse 1.6s infinite; }
@keyframes pulse { 50% { transform: scale(1.08); } }
@media (prefers-reduced-motion: reduce) { .node--current .node__btn { animation: none; } }
.node__name { font-weight: 700; font-size: 0.95rem; line-height: 1.3; background: rgba(255, 255, 255, 0.75); border-radius: 10px; padding: 0.1rem 0.5rem; }
.node__stars { color: #ffb400; }
.node__tag { font-size: 0.8rem; font-weight: 700; background: #fff; border-radius: 999px; padding: 0.1rem 0.6rem; }
.node__tag.late { color: #dc2626; }
.finish { align-self: center; width: 84px; height: 84px; border-radius: 50%; background: linear-gradient(135deg, #ffd54a, #ff9f1c); color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; box-shadow: 0 7px 0 #c77700; }
.finish i { font-size: 1.8rem; }
.finish small { font-size: 0.62rem; font-weight: 700; }
.empty { text-align: center; padding: 2rem; font-weight: 700; }
@media (max-width: 560px) { .node { transform: translateX(calc(var(--x) * 0.5)); } }
</style>
