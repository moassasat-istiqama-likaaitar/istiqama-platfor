<template>
  <!-- طريق متعرّج عريض يربط المحطات (دروس أو تحديات)، فوق خلفية منظر تتبدّل كل عدة محطات.
       رسوم أصلية بسيطة (سماء، بحر، غابة، صحراء، جبال، واحة) — للبراعم. -->
  <div class="wr" :style="{ height: total + 'px' }">
    <!-- الخلفيات: شريط لكل مرحلة -->
    <div v-for="(b, bi) in bands" :key="bi" class="wr__band" :class="`wr__band--${b.land.key}`" :style="{ top: b.top + 'px', height: b.height + 'px' }">
      <span class="wr__land"><span>{{ b.land.icon }}</span>{{ b.land.name }}</span>
      <svg class="wr__art" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true" v-html="b.land.art" />
    </div>
    <!-- الطريق -->
    <svg class="wr__road" :viewBox="`0 0 100 ${total}`" preserveAspectRatio="none" aria-hidden="true">
      <path :d="path" class="wr__edge" vector-effect="non-scaling-stroke" />
      <path :d="path" class="wr__lane" vector-effect="non-scaling-stroke" />
      <path :d="donePath" class="wr__done" vector-effect="non-scaling-stroke" />
    </svg>
    <!-- المحطات -->
    <div v-for="(n, i) in nodes" :key="n.key" class="wr__node" :class="`is-${n.state}`" :style="{ left: pts[i].x + '%', top: pts[i].y + 'px', '--nc': n.color || 'var(--c, #6c5ce7)' }">
      <div v-if="n.stars !== undefined" class="wr__stars"><i v-for="k in 3" :key="k" class="pi" :class="k <= n.stars ? 'pi-star-fill' : 'pi-star'" /></div>
      <component :is="n.to && n.state !== 'locked' ? 'RouterLink' : 'span'" :to="n.to" class="wr__btn" :aria-label="n.label" @click="$emit('tap', n)">
        <i v-if="n.state === 'locked'" class="pi pi-lock" />
        <i v-else-if="n.state === 'done'" class="pi pi-star-fill" />
        <i v-else-if="n.state === 'wait'" class="pi pi-hourglass" />
        <i v-else-if="n.icon" :class="n.icon" />
        <span v-else>{{ i + 1 }}</span>
      </component>
      <span class="wr__label">{{ n.label }}</span>
      <span v-if="n.sub" class="wr__sub" :class="{ late: n.late }">{{ n.sub }}</span>
    </div>
    <div class="wr__finish" :style="{ left: finish.x + '%', top: finish.y + 'px' }"><i class="pi pi-trophy" /></div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  nodes: { type: Array, default: () => [] }, // [{ key, label, sub?, to?, state: done|current|next|locked|wait, icon?, stars?, color?, late? }]
  per: { type: Number, default: 4 }, // عدد المحطات في كل منظر
  lands: { type: Array, default: () => ['sky', 'sea', 'forest', 'desert', 'mountain', 'oasis'] }
})
defineEmits(['tap'])
const LANDS = {
  sky: { key: 'sky', name: 'السماء', icon: '☁️', art: '<g fill="#fff" opacity=".9"><ellipse cx="70" cy="70" rx="40" ry="14"/><ellipse cx="95" cy="62" rx="26" ry="14"/><ellipse cx="320" cy="90" rx="46" ry="15"/><ellipse cx="345" cy="80" rx="28" ry="14"/></g>' },
  sea: { key: 'sea', name: 'البحر', icon: '🌊', art: '<path d="M0 120 L0 75 Q40 60 80 75 T160 75 T240 75 T320 75 T400 72 L400 120Z" fill="#7cc6ef"/><path d="M0 95 Q40 83 80 95 T160 95 T240 95 T320 95 T400 93" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>' },
  forest: { key: 'forest', name: 'الغابة', icon: '🌳', art: '<path d="M0 120 L0 85 Q50 68 100 85 T200 80 T300 86 T400 76 L400 120Z" fill="#9bd18b"/><g fill="#4f9d58"><path d="M40 90 l14-36 14 36z"/><path d="M330 84 l12-30 12 30z"/><path d="M360 90 l10-26 10 26z"/></g>' },
  desert: { key: 'desert', name: 'الصحراء', icon: '🏜️', art: '<path d="M0 120 L0 88 Q80 58 160 86 T320 82 T400 88 L400 120Z" fill="#f3cf86"/><circle cx="350" cy="34" r="14" fill="#ffb627"/>' },
  mountain: { key: 'mountain', name: 'الجبال', icon: '⛰️', art: '<path d="M0 120 L70 58 L120 98 L190 40 L270 102 L330 62 L400 98 L400 120Z" fill="#a9b6c8"/><path d="M190 40 l-12 14 h24z M70 58 l-9 10 h18z" fill="#fff"/>' },
  oasis: { key: 'oasis', name: 'الواحة', icon: '🌴', art: '<path d="M0 120 L0 92 Q100 76 200 90 T400 88 L400 120Z" fill="#e9d79a"/><ellipse cx="200" cy="100" rx="56" ry="8" fill="#5cc3d6"/><path d="M120 96 q2-26 6-34 m-6 2 q-12-5-20 4 m20-4 q12-5 20 4" stroke="#3f8a4a" stroke-width="4" fill="none" stroke-linecap="round"/>' }
}
const STEP = 150 // المسافة العمودية بين محطتين
const TOP = 90
const X = [28, 72] // يمين/يسار بالتناوب كما في الطريق المتعرّج
const pts = computed(() => props.nodes.map((_, i) => ({ x: X[i % 2], y: TOP + i * STEP })))
const finish = computed(() => ({ x: X[props.nodes.length % 2], y: TOP + props.nodes.length * STEP - 20 }))
const total = computed(() => TOP + props.nodes.length * STEP + 60)
const curve = (ps) => ps.reduce((d, p, i) => {
  if (!i) return `M ${p.x} ${p.y}`
  const q = ps[i - 1], my = (q.y + p.y) / 2
  return `${d} C ${q.x} ${my}, ${p.x} ${my}, ${p.x} ${p.y}`
}, '')
const path = computed(() => curve([...pts.value, finish.value]))
const lastDone = computed(() => props.nodes.reduce((k, n, i) => (n.state === 'done' || n.state === 'wait' ? i : k), -1))
const donePath = computed(() => (lastDone.value > 0 ? curve(pts.value.slice(0, lastDone.value + 1)) : ''))
const bands = computed(() => {
  const out = []
  const count = Math.max(1, Math.ceil(props.nodes.length / props.per))
  for (let b = 0; b < count; b++) {
    const top = b === 0 ? 0 : TOP + b * props.per * STEP - STEP / 2
    const end = b === count - 1 ? total.value : TOP + (b + 1) * props.per * STEP - STEP / 2
    out.push({ top, height: end - top, land: LANDS[props.lands[b % props.lands.length]] })
  }
  return out
})
</script>

<style scoped>
.wr { position: relative; width: 100%; max-width: 620px; margin-inline: auto; border-radius: 32px; overflow: hidden; box-shadow: var(--shadow); }
.wr__band { position: absolute; inset-inline: 0; }
.wr__band--sky { background: linear-gradient(#cfeaff, #eaf6ff); }
.wr__band--sea { background: linear-gradient(#e0f3fd, #b9e2f8); }
.wr__band--forest { background: linear-gradient(#e6f7df, #cdeec2); }
.wr__band--desert { background: linear-gradient(#fff6e0, #fbe2ae); }
.wr__band--mountain { background: linear-gradient(#eef2f8, #d9e1ec); }
.wr__band--oasis { background: linear-gradient(#fdf7df, #f1e6bb); }
.wr__land { position: absolute; top: 12px; inset-inline-start: 16px; font-family: var(--font-display); font-weight: 700; font-size: 1.05rem; display: flex; gap: 0.35rem; align-items: center; background: rgba(255, 255, 255, 0.7); border-radius: 999px; padding: 0.15rem 0.7rem; z-index: 1; }
.wr__art { position: absolute; inset-inline: 0; bottom: 0; width: 100%; height: 110px; }
.wr__road { position: absolute; inset: 0; width: 100%; height: 100%; }
.wr__edge { fill: none; stroke: rgba(0, 0, 0, 0.08); stroke-width: 52; stroke-linecap: round; }
.wr__lane { fill: none; stroke: #fff; stroke-width: 44; stroke-linecap: round; }
.wr__done { fill: none; stroke: #ffd666; stroke-width: 12; stroke-linecap: round; stroke-dasharray: 2 16; }
.wr__node { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 0.25rem; width: 160px; text-align: center; z-index: 2; }
.wr__btn { display: grid; place-items: center; width: 78px; height: 78px; border-radius: 50%; text-decoration: none; background: color-mix(in srgb, var(--nc) 35%, #fff); color: #fff; border: 5px solid #fff; box-shadow: 0 6px 0 color-mix(in srgb, var(--nc) 40%, #bbb); font-family: var(--font-display); font-size: 1.6rem; font-weight: 800; }
.wr__btn i { font-size: 1.7rem; }
.is-done .wr__btn { background: #ffc93c; box-shadow: 0 6px 0 #d99a00; }
.is-wait .wr__btn { background: #9cc3ff; box-shadow: 0 6px 0 #6f9ad8; }
.is-current .wr__btn { background: var(--nc); box-shadow: 0 6px 0 color-mix(in srgb, var(--nc) 60%, #000); animation: pulse 1.6s infinite; }
.is-locked .wr__btn { background: #d7dce3; color: #8792a2; box-shadow: 0 6px 0 #b4bcc8; }
@keyframes pulse { 50% { transform: scale(1.08); } }
@media (prefers-reduced-motion: reduce) { .is-current .wr__btn { animation: none; } }
.wr__stars { color: #ffb400; font-size: 0.85rem; letter-spacing: 1px; }
.wr__stars .pi-star { color: rgba(0, 0, 0, 0.25); }
.wr__label { font-weight: 700; font-size: 0.92rem; line-height: 1.3; background: rgba(255, 255, 255, 0.85); border-radius: 10px; padding: 0.1rem 0.5rem; }
.wr__sub { font-size: 0.78rem; font-weight: 700; background: #fff; border-radius: 999px; padding: 0.05rem 0.55rem; }
.wr__sub.late { color: #dc2626; }
.wr__finish { position: absolute; transform: translate(-50%, -50%); width: 70px; height: 70px; border-radius: 50%; background: linear-gradient(135deg, #ffd54a, #ff9f1c); color: #fff; display: grid; place-items: center; box-shadow: 0 6px 0 #c77700; z-index: 2; }
.wr__finish i { font-size: 1.7rem; }
@media (max-width: 480px) { .wr__node { width: 130px; } .wr__btn { width: 66px; height: 66px; } .wr__label { font-size: 0.84rem; } }
</style>
