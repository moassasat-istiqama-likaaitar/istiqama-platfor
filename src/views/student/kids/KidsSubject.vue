<template>
  <!-- ST03 (البراعم): المادة -->
  <div class="ks" :style="{ '--c': s.color, '--a': s.accent }">
    <header class="ks__head">
      <RouterLink to="/app/my-lessons" class="ks__back" aria-label="رجوع"><i class="pi pi-arrow-right flip" /></RouterLink>
      <span class="ks__icon"><i :class="s.icon" /></span>
      <div>
        <h1>{{ s.name }}</h1>
        <div class="ks__stars"><i v-for="n in 5" :key="n" class="pi" :class="n <= Math.round(s.progress / 20) ? 'pi-star-fill' : 'pi-star'" /></div>
      </div>
    </header>

    <!-- خريطة الجزر: كل محور جزيرة عائمة (المقفلة عليها قفل)، وعند فتحها يظهر طريقها المتعرّج بدروسها -->
    <template v-if="!cur">
      <div class="isles">
        <svg class="isles__clouds" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="#fff" opacity=".75"><ellipse cx="60" cy="40" rx="50" ry="16"/><ellipse cx="90" cy="32" rx="30" ry="16"/><ellipse cx="330" cy="150" rx="56" ry="17"/><ellipse cx="360" cy="140" rx="30" ry="15"/><ellipse cx="120" cy="260" rx="60" ry="16"/></g></svg>
        <button v-for="(ax, ai) in groups" :key="ai" type="button" class="isle" :class="{ locked: ax.locked, done: ax.done === ax.lessons.length }" :style="{ '--i': ai }" :disabled="ax.locked" @click="open(ai)">
          <svg viewBox="0 0 160 130" class="isle__art" aria-hidden="true" v-html="islandArt(ai)" />
          <span v-if="ax.locked" class="isle__lock"><i class="pi pi-lock" /></span>
          <span class="isle__name">{{ axisName(ax.name) }}</span>
          <span class="isle__prog"><i class="pi pi-star-fill" /> {{ ax.done }}/{{ ax.lessons.length }}</span>
        </button>
      </div>
    </template>
    <template v-else>
      <button v-if="groups.length > 1" type="button" class="ks__toMap" @click="cur = null"><i class="pi pi-map" /> كل الجزر</button>
      <h2 class="ks__isle">{{ axisName(cur.name) }}</h2>
      <WindingRoad :nodes="roadNodes" :per="4" :lands="LAND_ORDER[curIndex % LAND_ORDER.length]" @tap="tap" />
    </template>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { chime } from '@/utils/celebrate'
import WindingRoad from '@/components/student/WindingRoad.vue'

const props = defineProps({ s: { type: Object, required: true } })
const groups = computed(() => props.s.axes.map((a) => {
  const ls = props.s.lessons.filter((l) => l.axis === a.name)
  return { name: a.name, lessons: ls, done: ls.filter((l) => l.state === 'done').length, locked: ls.every((l) => l.state === 'locked') }
}))
// تُفتح مباشرة الجزيرة التي فيها الدرس الحالي إن كان المحور واحداً
const curIndex = ref(props.s.axes.length === 1 ? 0 : -1)
const cur = computed({ get: () => groups.value[curIndex.value] || null, set: (v) => (curIndex.value = v === null ? -1 : curIndex.value) })
const open = (i) => { tap(); curIndex.value = i }
const LAND_ORDER = [['sky', 'sea', 'forest'], ['forest', 'mountain', 'sky'], ['sea', 'oasis', 'desert'], ['desert', 'oasis', 'mountain']]
const roadNodes = computed(() => (cur.value?.lessons || []).map((l, i) => ({
  key: l.id, to: `/app/lesson/${l.id}`, label: l.title, state: l.state === 'open' ? 'next' : l.state,
  stars: l.state === 'done' ? 3 : undefined, sub: l.state === 'current' ? 'ابدأ من هنا' : ''
})))
// رسوم جزر أصلية: قاعدة صخرية عائمة، وعشب، ومعلم مختلف لكل جزيرة
const LANDMARKS = [
  '<rect x="70" y="22" width="20" height="38" rx="4" fill="#fff"/><path d="M66 24 L80 6 L94 24Z" fill="#8e7cf0"/><rect x="76" y="40" width="8" height="12" rx="4" fill="#8e7cf0"/>',
  '<rect x="76" y="34" width="8" height="26" fill="#8b5a2b"/><circle cx="80" cy="28" r="20" fill="#5fb85a"/><circle cx="66" cy="36" r="12" fill="#6fca69"/><circle cx="94" cy="36" r="12" fill="#6fca69"/>',
  '<rect x="60" y="34" width="40" height="26" rx="3" fill="#fff4d6"/><path d="M56 36 L80 16 L104 36Z" fill="#ef7d57"/><rect x="74" y="44" width="12" height="16" rx="6" fill="#c56b3c"/>',
  '<path d="M60 60 Q60 24 80 24 Q100 24 100 60Z" fill="#fff"/><path d="M72 30 Q80 8 88 30Z" fill="#46b3e6"/><rect x="76" y="44" width="8" height="16" rx="4" fill="#46b3e6"/>',
  '<path d="M78 60 q2-30 6-40" stroke="#8b5a2b" stroke-width="5" fill="none"/><path d="M84 22 q-16-6-26 4 M84 22 q16-6 26 4 M84 22 q-10 10-8 20 M84 22 q10 10 8 20" stroke="#3f8a4a" stroke-width="5" fill="none" stroke-linecap="round"/>'
]
const islandArt = (i) => `<ellipse cx="80" cy="122" rx="40" ry="5" fill="rgba(0,0,0,.08)"/><path d="M22 66 Q80 140 138 66Z" fill="#a78a6e"/><path d="M40 70 Q80 118 120 70Z" fill="#8a6d55"/><ellipse cx="80" cy="64" rx="60" ry="16" fill="#7fd36e"/><ellipse cx="80" cy="60" rx="56" ry="13" fill="#9be27f"/>${LANDMARKS[i % LANDMARKS.length]}`
const axisName = (n) => (n.includes(':') ? n.split(':').slice(1).join(':').trim() : n)
const tap = () => chime('tap', 'kids')
</script>

<style scoped>
.node--locked { opacity: 0.45; pointer-events: none; filter: grayscale(0.6); }
.ks { display: flex; flex-direction: column; gap: 1rem; }
.ks__head { display: flex; align-items: center; gap: 1rem; padding: 1rem 1.25rem; border-radius: 32px; background: var(--c); color: #fff; box-shadow: 0 8px 0 color-mix(in srgb, var(--c) 60%, #000); }
.ks__back { width: 52px; height: 52px; border-radius: 50%; background: rgba(255, 255, 255, 0.25); color: #fff; display: grid; place-items: center; text-decoration: none; font-size: 1.3rem; }
.ks__icon { width: 72px; height: 72px; border-radius: 50%; background: #fff; color: var(--c); display: grid; place-items: center; }
.ks__icon i { font-size: 2rem; }
.ks__head h1 { margin: 0; font-size: 2rem; }
.ks__stars i { color: #ffe066; font-size: 1.2rem; margin-inline-end: 2px; }
.isles { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.2rem 0.8rem; padding: 1.4rem 1rem 1.6rem; border-radius: 32px; overflow: hidden; background: linear-gradient(#bfe6ff 0%, #8fd3f7 55%, #5cb8e8 100%); box-shadow: var(--shadow); }
.isles__clouds { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.isle { position: relative; border: 0; background: none; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 0.2rem; font: inherit; color: inherit; animation: float 5s ease-in-out infinite; animation-delay: calc(var(--i) * -1.3s); }
.isle:nth-child(odd) { transform: translateY(18px); }
.isle__art { width: min(170px, 100%); height: auto; filter: drop-shadow(0 8px 10px rgba(0, 60, 110, 0.18)); }
.isle__name { font-family: var(--font-display); font-weight: 800; font-size: 1.05rem; color: #fff; text-shadow: 0 2px 0 color-mix(in srgb, var(--c) 70%, #000), 0 0 6px rgba(0, 0, 0, 0.25); text-align: center; line-height: 1.25; }
.isle__prog { font-size: 0.82rem; font-weight: 700; background: rgba(255, 255, 255, 0.85); border-radius: 999px; padding: 0.05rem 0.6rem; }
.isle__prog i { color: #ffb400; }
.isle.locked { cursor: default; }
.isle.locked .isle__art { filter: grayscale(0.55) brightness(0.95) drop-shadow(0 8px 10px rgba(0, 60, 110, 0.15)); }
.isle__lock { position: absolute; top: 34%; inset-inline-start: 50%; transform: translateX(50%); width: 52px; height: 52px; border-radius: 50%; background: linear-gradient(#f1f4f8, #c9d1dc); border: 4px solid #fff; display: grid; place-items: center; color: #5b6676; font-size: 1.4rem; box-shadow: 0 4px 0 #9aa5b4; }
[dir='rtl'] .isle__lock { transform: translateX(50%); }
@keyframes float { 50% { margin-top: -8px; } }
@media (prefers-reduced-motion: reduce) { .isle { animation: none; } }
.ks__toMap { align-self: flex-start; border: 0; background: var(--surface); border-radius: 999px; padding: 0.45rem 1rem; font: inherit; font-weight: 700; cursor: pointer; box-shadow: var(--shadow); display: inline-flex; gap: 0.4rem; align-items: center; }
.ks__isle { margin: 0; font-family: var(--font-display); font-size: 1.4rem; }
@media (max-width: 560px) { .ks__icon { display: none; } }
</style>
