<template>
  <!-- بطاقاتي الشهرية: بطاقة لكل شهر (التقدّم، النشاط، المعدل، الشارات) مع أرشيف الأشهر ومنحنى التطوّر — للتحفيز -->
  <section class="mc" :class="`mc--${theme}`">
    <header class="mc__head">
      <h3><i class="pi pi-calendar" /> {{ theme === 'kids' ? 'بطاقاتي الشهرية' : 'بطاقاتي الشهرية' }}</h3>
      <div class="mc__trend" aria-label="تطوّر التقدّم">
        <span v-for="c in [...cards].reverse()" :key="c.key" :style="{ height: Math.max(20, c.progress) + '%' }" :class="{ on: c.key === sel?.key }" :title="`${c.month}: ${c.progress}%`" @click="sel = c" />
      </div>
    </header>
    <div class="mc__tabs">
      <button v-for="c in cards" :key="c.key" type="button" :class="{ on: c.key === sel?.key }" @click="sel = c">{{ c.month }}<i v-if="c.current" class="pi pi-circle-fill" /></button>
    </div>
    <article v-if="sel" class="mc__card">
      <div class="mc__title"><b>{{ sel.label }}</b><small v-if="sel.current">الشهر الحالي</small></div>
      <div class="mc__stats">
        <div><i class="pi pi-chart-line" /><b>{{ sel.progress }}%</b><small>التقدّم</small></div>
        <div><i class="pi pi-bolt" /><b>{{ sel.activeDays }}</b><small>يوم نشاط</small></div>
        <div><i class="pi pi-book" /><b>{{ sel.lessonsDone }}</b><small>درس أنجزته</small></div>
        <div><i class="pi pi-star" /><b>{{ sel.average ?? '—' }}<template v-if="sel.average !== null">/20</template></b><small>المعدل <em v-if="sel.delta" :class="sel.delta > 0 ? 'up' : 'down'">{{ sel.delta > 0 ? '▲' : '▼' }} {{ Math.abs(sel.delta) }}</em></small></div>
      </div>
      <div v-if="sel.badges.length" class="mc__badges">
        <span v-for="b in sel.badges" :key="b.id" class="mc__badge"><i :class="b.icon || 'pi pi-star'" /> {{ b.title || b.name }}</span>
      </div>
      <ul class="mc__hl"><li v-for="h in sel.highlights" :key="h"><i class="pi pi-sparkles" /> {{ h }}</li></ul>
    </article>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { monthlyCards } from '@/api/learning'
import { useStudentStore } from '@/stores/student'

defineProps({ theme: { type: String, default: 'teens' } })
const student = useStudentStore()
const cards = ref([])
const sel = ref(null)
onMounted(async () => {
  cards.value = await monthlyCards(student.personId, student.levelId)
  sel.value = cards.value[0]
})
</script>

<style scoped>
.mc { background: var(--surface, #fff); border: 1px solid var(--line, #e5e7eb); border-radius: 18px; padding: 1rem; margin-bottom: 1rem; }
.mc__head { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; }
.mc__head h3 { margin: 0; font-size: 1.05rem; display: flex; gap: 0.45rem; align-items: center; }
.mc__trend { display: flex; align-items: flex-end; gap: 4px; height: 38px; }
.mc__trend span { width: 10px; border-radius: 4px 4px 0 0; background: color-mix(in srgb, var(--c, var(--brand, #3159e8)) 35%, transparent); cursor: pointer; }
.mc__trend span.on { background: var(--c, var(--brand, #3159e8)); }
.mc__tabs { display: flex; gap: 0.35rem; overflow-x: auto; margin: 0.8rem 0; padding-bottom: 0.2rem; }
.mc__tabs button { border: 1px solid var(--line, #e5e7eb); background: transparent; border-radius: 999px; padding: 0.3rem 0.8rem; font: inherit; font-size: 0.84rem; cursor: pointer; white-space: nowrap; display: inline-flex; gap: 0.3rem; align-items: center; color: inherit; }
.mc__tabs button i { font-size: 0.4rem; color: #16a34a; }
.mc__tabs button.on { background: var(--c, var(--brand, #3159e8)); border-color: transparent; color: #fff; }
.mc__card { border-radius: 16px; padding: 1rem; background: linear-gradient(135deg, color-mix(in srgb, var(--c, var(--brand, #3159e8)) 12%, transparent), transparent); }
.mc__title { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.7rem; }
.mc__title small { font-size: 0.75rem; background: #dcfce7; color: #166534; padding: 0.1rem 0.5rem; border-radius: 999px; }
.mc__stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.5rem; }
.mc__stats div { background: var(--surface, #fff); border-radius: 12px; padding: 0.6rem 0.4rem; display: flex; flex-direction: column; align-items: center; gap: 0.15rem; text-align: center; min-width: 0; }
.mc__stats i { color: var(--c, var(--brand, #3159e8)); }
.mc__stats b { font-size: 1.15rem; }
.mc__stats small { font-size: 0.74rem; color: var(--muted, #64748b); }
.mc__stats em { font-style: normal; font-weight: 700; }
.mc__stats .up { color: #16a34a; }
.mc__stats .down { color: #dc2626; }
.mc__badges { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.7rem; }
.mc__badge { background: #fff7e0; color: #92400e; border-radius: 999px; padding: 0.25rem 0.7rem; font-size: 0.82rem; display: inline-flex; gap: 0.3rem; align-items: center; }
.mc__hl { list-style: none; margin: 0.7rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.88rem; }
.mc__hl i { color: #f5a400; }
.mc--kids { border-radius: 26px; border-width: 3px; }
.mc--kids .mc__stats b { font-size: 1.35rem; }
@media (max-width: 480px) { .mc__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
