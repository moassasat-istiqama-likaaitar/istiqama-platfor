<template>
  <!-- SM13: طلبات التسجيل — من سجّل نفسه (ولي أو تلميذ متوسط فما فوق). المدير يقبل (مع اختيار القسم) أو يرفض بملاحظة.
       ما تنشئه الإدارة بنفسها لا يمرّ من هنا: مفعّل مباشرة. -->
  <div>
    <PageHeader title="طلبات التسجيل" :subtitle="isTop ? 'طلبات التسجيل الذاتي في كل المدارس.' : 'من سجّل نفسه في مدرستك. القبول ينشئ الحساب مفعّلاً بكلمة المرور التي اختارها صاحبه.'" />
    <div class="tabs">
      <button v-for="tb in TABS" :key="tb.value" type="button" class="pill" :class="{ 'is-active': tab === tb.value }" @click="tab = tb.value">{{ tb.label }} <span class="pill__count">{{ list.filter((r) => r.status === tb.value).length }}</span></button>
    </div>
    <div class="grid">
      <article v-for="r in shown" :key="r.id" class="panel rq">
        <header>
          <span class="ic" :class="r.type"><i :class="r.type === 'parent' ? 'pi pi-users' : 'pi pi-user'" /></span>
          <div><b>{{ r.firstName }} {{ r.lastName }}</b><small class="muted">{{ r.typeLabel }}<template v-if="r.levelName"> · {{ r.levelName }}</template><template v-if="isTop"> · {{ r.schoolName }}</template> · {{ ago(r.at) }}</small></div>
        </header>
        <dl>
          <dt>اسم الأب</dt><dd>{{ r.fatherName }}{{ r.grandfatherName ? ` بن ${r.grandfatherName}` : '' }}</dd>
          <dt>تاريخ الميلاد</dt><dd>{{ r.birthDate }}</dd>
          <template v-if="r.relation"><dt>صلة القرابة</dt><dd>{{ r.relation }}</dd></template>
          <template v-if="r.phone"><dt>الهاتف</dt><dd dir="ltr">{{ r.phone }}</dd></template>
          <template v-if="r.ksar || r.clan"><dt>القصر / العشيرة</dt><dd>{{ [r.ksar, r.clan].filter(Boolean).join(' · ') }}</dd></template>
          <dt>اسم المستخدم</dt><dd dir="ltr">{{ r.username }}</dd>
        </dl>
        <div v-if="r.children.length" class="kids">
          <b>الأبناء ({{ r.children.length }})</b>
          <div v-for="(c, i) in r.children" :key="i" class="kid">
            <span>{{ c.firstName }} {{ c.lastName }} · {{ c.levelName }} · {{ c.birthDate }}</span>
            <Select v-if="r.status === 'pending'" v-model="pick[r.id].kids[i]" :options="classesFor(r, c.levelId)" option-label="label" option-value="value" placeholder="القسم" class="sel" empty-message="لا قسم لهذا المستوى في المدرسة" />
          </div>
        </div>
        <div v-if="r.type === 'student' && r.status === 'pending'" class="kid"><span>قسم التلميذ</span><Select v-model="pick[r.id].cls" :options="classesFor(r, r.levelId)" option-label="label" option-value="value" placeholder="القسم" class="sel" empty-message="لا قسم لهذا المستوى في المدرسة" /></div>
        <p v-if="r.status === 'rejected'" class="st rej">رُفض: {{ r.note }}</p>
        <p v-if="r.status === 'approved'" class="st ok">قُبل وأُنشئ الحساب ({{ r.by }})</p>
        <footer v-if="r.status === 'pending'">
          <Button label="رفض" icon="pi pi-times" text severity="danger" size="small" @click="Object.assign(rej, { open: true, r, note: '' })" />
          <Button label="قبول" icon="pi pi-check" size="small" :disabled="!ready(r)" @click="approve(r)" />
        </footer>
      </article>
      <div v-if="!shown.length" class="panel empty">لا طلبات هنا.</div>
    </div>
    <Dialog v-model:visible="rej.open" modal header="رفض الطلب" :style="{ width: 'min(440px, 95vw)' }">
      <label class="fl"><span>سبب الرفض *</span><Textarea v-model="rej.note" rows="3" auto-resize fluid /></label>
      <template #footer><Button label="إلغاء" text severity="secondary" @click="rej.open = false" /><Button label="رفض" severity="danger" :disabled="!rej.note.trim()" @click="reject" /></template>
    </Dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import Button from 'primevue/button'
import Select from 'primevue/select'
import Dialog from 'primevue/dialog'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import PageHeader from '@/components/PageHeader.vue'
import { useAuthStore } from '@/stores/auth'
import { useCatalog } from '@/composables/useCatalog'
import { listRegistrations, approveRegistration, rejectRegistration } from '@/api/registrations'
import { fullName } from '@/api/people'

const auth = useAuthStore()
const cat = useCatalog()
const toast = useToast()
const isTop = ['super_admin', 'admin'].includes(auth.role)
const TABS = [{ value: 'pending', label: 'بانتظار القرار' }, { value: 'approved', label: 'مقبولة' }, { value: 'rejected', label: 'مرفوضة' }]
const tab = ref('pending')
const list = ref([])
const pick = reactive({})
const rej = reactive({ open: false, r: null, note: '' })
const shown = computed(() => list.value.filter((r) => r.status === tab.value))
const classesFor = (r, levelId) => cat.classes.filter((c) => c.schoolId === r.schoolId && c.levelId === levelId).map((c) => ({ label: c.name, value: c.id }))
const ready = (r) => (r.type === 'student' ? !!pick[r.id]?.cls : r.children.every((_, i) => pick[r.id]?.kids[i]))
const ago = (d) => { const h = Math.round((Date.now() - new Date(d)) / 36e5); return h < 24 ? `منذ ${h || 1} سا` : `منذ ${Math.round(h / 24)} يوم` }
const actor = () => ({ role: auth.role, schoolId: auth.active.school?.id, name: fullName(auth.person) })
async function load() {
  list.value = await listRegistrations(isTop ? null : auth.active.school?.id)
  list.value.forEach((r) => (pick[r.id] ||= { cls: null, kids: r.children.map(() => null) }))
}
onMounted(load)
async function approve(r) {
  try {
    await approveRegistration(r.id, { classId: pick[r.id].cls, childClassIds: pick[r.id].kids }, actor())
    toast.add({ severity: 'success', summary: 'قُبل الطلب', detail: 'أُنشئ الحساب مفعّلاً، ويدخل صاحبه بما اختاره', life: 2800 })
    load()
  } catch (e) {
    toast.add({ severity: 'warn', summary: e.message, life: 2800 })
  }
}
async function reject() {
  try {
    await rejectRegistration(rej.r.id, rej.note, actor())
    rej.open = false
    toast.add({ severity: 'info', summary: 'رُفض الطلب', life: 2000 })
    load()
  } catch (e) {
    toast.add({ severity: 'warn', summary: e.message, life: 2800 })
  }
}
</script>

<style scoped>
.tabs { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 1rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); gap: 1rem; }
.rq header { display: flex; gap: 0.6rem; align-items: center; margin-bottom: 0.6rem; }
.rq header div { display: flex; flex-direction: column; min-width: 0; }
.ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: #e0e7ff; color: #3730a3; flex-shrink: 0; }
.ic.student { background: #dcfce7; color: #166534; }
dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.25rem 0.7rem; margin: 0 0 0.6rem; font-size: 0.88rem; }
dt { color: var(--muted); }
dd { margin: 0; }
.kids { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 0.5rem; font-size: 0.88rem; }
.kid { display: flex; gap: 0.5rem; align-items: center; justify-content: space-between; flex-wrap: wrap; font-size: 0.88rem; }
.sel { min-width: 0; width: 170px; }
footer { display: flex; justify-content: flex-end; gap: 0.4rem; margin-top: 0.4rem; }
.st { font-size: 0.85rem; margin: 0.3rem 0 0; }
.st.rej { color: #b91c1c; }
.st.ok { color: #15803d; }
.empty { padding: 2rem; text-align: center; color: var(--muted); }
</style>
