<template>
  <!-- تقدير المعلم: المحتوى بسؤالين (الشرح، الجاذبية والتصميم)، والتقييم بسؤال (الأهمية). يُؤكَّد قبل الحفظ ليكون التقدير بجدية -->
  <div class="tr">
    <span v-if="saved" class="tr__done"><i class="pi pi-star-fill" /> قدّرته {{ savedAvg }}/5</span>
    <Button :label="saved ? 'تعديل تقديري' : 'قدّر هذا العنصر'" icon="pi pi-star" size="small" text @click="open = true" />
    <Dialog v-model:visible="open" modal header="تقدير المعلم" :style="{ width: 'min(460px, 95vw)' }">
      <p class="muted small">تقديرك يظهر في تقارير المحرر والإدارة العامة، ويساعد على تحسين المكتبة. قدّر بعناية.</p>
      <div v-for="q in QS[kind]" :key="q.key" class="tr__q">
        <b>{{ q.label }}</b>
        <StarRate v-model="vals[q.key]" />
      </div>
      <template #footer>
        <Button label="إلغاء" text severity="secondary" @click="open = false" />
        <Button label="إرسال التقدير" icon="pi pi-check" :disabled="QS[kind].some((q) => !vals[q.key])" @click="confirm = true" />
      </template>
    </Dialog>
    <Dialog v-model:visible="confirm" modal header="تأكيد التقدير" :style="{ width: 'min(420px, 95vw)' }">
      <p>هل تؤكد تقديرك؟</p>
      <ul class="tr__sum"><li v-for="q in QS[kind]" :key="q.key">{{ q.label }}: <b>{{ vals[q.key] }}/5</b></li></ul>
      <p class="muted small">التقدير مسؤولية: يُعتمد عليه في اختيار المحتوى وتحسينه.</p>
      <template #footer>
        <Button label="رجوع" text severity="secondary" @click="confirm = false" />
        <Button label="نعم، أؤكد" icon="pi pi-check" @click="save" />
      </template>
    </Dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { useToast } from 'primevue/usetoast'
import StarRate from '@/components/ui/StarRate.vue'
import { useAuthStore } from '@/stores/auth'
import { rate, myCriteria } from '@/api/ratings'

const props = defineProps({ itemId: { type: String, required: true }, kind: { type: String, default: 'content' } })
const QS = {
  content: [{ key: 'explain', label: 'إلى أي مدى يشرح هذا المحتوى الفكرة؟' }, { key: 'design', label: 'إلى أي مدى هذا المحتوى جذاب ومصمَّم جيداً؟' }],
  activity: [{ key: 'importance', label: 'إلى أي مدى هذا التقييم مهم؟' }]
}
const auth = useAuthStore()
const toast = useToast()
const open = ref(false)
const confirm = ref(false)
const vals = reactive({})
const saved = ref(null)
const savedAvg = computed(() => saved.value && Math.round((Object.values(saved.value).reduce((a, b) => a + b, 0) / Object.values(saved.value).length) * 10) / 10)
watch(() => props.itemId, (id) => {
  saved.value = myCriteria(id, auth.person.id)
  QS[props.kind].forEach((q) => (vals[q.key] = saved.value?.[q.key] || 0))
}, { immediate: true })
async function save() {
  const criteria = Object.fromEntries(QS[props.kind].map((q) => [q.key, vals[q.key]]))
  await rate(props.itemId, props.kind, auth.person.id, 'teacher', criteria)
  saved.value = criteria
  confirm.value = false
  open.value = false
  toast.add({ severity: 'success', summary: 'سُجّل تقديرك', life: 2000 })
}
</script>

<style scoped>
.tr { display: inline-flex; align-items: center; gap: 0.3rem; flex-wrap: wrap; }
.tr__done { font-size: 0.82rem; color: #b45309; display: inline-flex; gap: 0.25rem; align-items: center; }
.tr__q { display: flex; flex-direction: column; gap: 0.3rem; margin: 0.8rem 0; }
.tr__sum { margin: 0.4rem 0; padding-inline-start: 1.2rem; line-height: 1.9; }
.small { font-size: 0.85rem; }
</style>
