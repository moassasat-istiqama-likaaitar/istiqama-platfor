<template>
  <!-- AU05: طلب التسجيل — الولي يسجّل نفسه وأبناءه (تحت المتوسط)، والتلميذ من المتوسط فما فوق يسجّل نفسه.
       الطلب يصل إدارة المدرسة المختارة، ولا يعمل الحساب قبل قبوله. -->
  <div class="center">
    <section class="card reg">
      <template v-if="!done">
        <h2>طلب التسجيل في المنصة</h2>
        <p class="muted">يصل طلبك إدارة مدرستك، وتصلك الموافقة فتدخل باسم المستخدم وكلمة المرور اللذين تختارهما هنا.</p>

        <div class="who">
          <button type="button" :class="{ on: f.type === 'parent' }" @click="f.type = 'parent'"><i class="pi pi-users" /><b>أنا ولي</b><small>أسجّل نفسي وأبنائي في الابتدائي</small></button>
          <button type="button" :class="{ on: f.type === 'student' }" @click="f.type = 'student'"><i class="pi pi-user" /><b>أنا تلميذ</b><small>من المتوسط فما فوق</small></button>
        </div>

        <form class="form" @submit.prevent="submit">
          <h3>المدرسة</h3>
          <label class="field"><span>في أي مدرسة {{ f.type === 'parent' ? 'يدرس أبنائي' : 'أدرس' }}؟ *</span><Select v-model="f.schoolId" :options="schoolOpts" option-label="label" option-value="value" filter fluid placeholder="اختر المدرسة" /></label>
          <label v-if="f.type === 'student'" class="field"><span>مستواي الدراسي *</span><Select v-model="f.levelId" :options="levelOpts(false)" option-label="label" option-value="value" fluid :disabled="!f.schoolId" :placeholder="f.schoolId ? 'اختر مستواك' : 'اختر المدرسة أولاً'" empty-message="لا أقسام للمتوسط أو الثانوي في هذه المدرسة" /></label>

          <h3>بياناتي الشخصية</h3>
          <div class="grid">
            <label class="field"><span>الاسم *</span><InputText v-model="f.firstName" fluid /></label>
            <label class="field"><span>اللقب *</span><InputText v-model="f.lastName" fluid /></label>
            <label class="field"><span>اسم الأب *</span><InputText v-model="f.fatherName" fluid /></label>
            <label class="field"><span>اسم الجد</span><InputText v-model="f.grandfatherName" fluid /></label>
            <label class="field"><span>تاريخ الميلاد *</span><InputText v-model="f.birthDate" type="date" fluid /></label>
            <label class="field"><span>الجنس *</span><Select v-model="f.gender" :options="GENDERS" option-label="label" option-value="value" fluid /></label>
            <label class="field"><span>القصر</span><InputText v-model="f.ksar" fluid /></label>
            <label class="field"><span>العشيرة</span><InputText v-model="f.clan" fluid /></label>
            <label v-if="f.type === 'parent'" class="field"><span>صلة القرابة بالأبناء *</span><Select v-model="f.relation" :options="RELATIONS" fluid /></label>
            <label class="field"><span>الهاتف {{ f.type === 'parent' ? '*' : '' }}</span><InputText v-model="f.phone" dir="ltr" fluid /></label>
          </div>

          <template v-if="f.type === 'parent'">
            <h3>أبنائي في الابتدائي <small class="muted">(أبناء المتوسط والثانوي يسجّلون أنفسهم)</small></h3>
            <div v-for="(c, i) in f.children" :key="i" class="child">
              <InputText v-model="c.firstName" placeholder="الاسم" />
              <InputText v-model="c.fatherName" placeholder="اسم الأب" />
              <InputText v-model="c.birthDate" type="date" />
              <Select v-model="c.gender" :options="GENDERS" option-label="label" option-value="value" placeholder="الجنس" />
              <Select v-model="c.levelId" :options="levelOpts(true)" option-label="label" option-value="value" :placeholder="f.schoolId ? 'المستوى' : 'اختر المدرسة أولاً'" empty-message="لا أقسام ابتدائي في هذه المدرسة" />
              <Button icon="pi pi-times" text rounded severity="secondary" aria-label="حذف" @click="f.children.splice(i, 1)" />
            </div>
            <Button label="إضافة ابن" icon="pi pi-plus" text size="small" @click="f.children.push({ firstName: '', fatherName: f.firstName, birthDate: '', gender: 'male', levelId: null })" />
          </template>

          <h3>بيانات الدخول</h3>
          <div class="grid">
            <label class="field"><span>اسم المستخدم *</span><InputText v-model="f.username" dir="ltr" fluid autocomplete="off" /></label>
            <label class="field"><span>كلمة المرور * <small class="muted">(6 أحرف على الأقل)</small></span><Password v-model="f.password" toggle-mask :feedback="false" fluid :input-props="{ autocomplete: 'new-password' }" /></label>
          </div>
          <Message v-if="error" severity="error" size="small">{{ error }}</Message>
          <Button type="submit" label="إرسال الطلب" icon="pi pi-send" :loading="busy" fluid />
        </form>
      </template>
      <template v-else>
        <span class="icon"><i class="pi pi-check" /></span>
        <h2>وصل طلبك</h2>
        <p class="muted">أُرسل طلبك إلى إدارة {{ schoolName }}. بعد الموافقة تدخل باسم المستخدم <b dir="ltr">{{ f.username }}</b> وكلمة المرور التي اخترتها.</p>
      </template>
      <RouterLink :to="{ name: 'login' }" class="back"><i class="pi pi-arrow-right flip" /> العودة إلى صفحة الدخول</RouterLink>
    </section>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import InputText from 'primevue/inputtext'
import Password from 'primevue/password'
import Select from 'primevue/select'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { schools, levels, classes } from '@/mock/db'
import { GENDERS, RELATIONS } from '@/config/personFields'
import { submitRegistration } from '@/api/registrations'

const schoolOpts = schools.filter((s) => s.status !== 'inactive').map((s) => ({ label: s.name, value: s.id }))
// المستويات المتاحة: ما فيه أقسام في المدرسة المختارة فقط (حتى يجد المدير قسماً عند القبول)
const levelOpts = (primary) => levels.filter((l) => (l.phase === 'primary') === primary && classes.some((c) => c.schoolId === f.schoolId && c.levelId === l.id)).map((l) => ({ label: l.name, value: l.id }))
const f = reactive({ type: 'parent', schoolId: null, levelId: null, firstName: '', lastName: '', fatherName: '', grandfatherName: '', birthDate: '', gender: 'male', ksar: '', clan: '', relation: null, phone: '', username: '', password: '', children: [] })
const busy = ref(false)
const error = ref('')
const done = ref(false)
const schoolName = computed(() => schools.find((s) => s.id === f.schoolId)?.name)
async function submit() {
  error.value = ''
  busy.value = true
  try {
    await submitRegistration(JSON.parse(JSON.stringify({ ...f, children: f.type === 'parent' ? f.children.map((c) => ({ ...c, lastName: f.lastName })) : [], levelId: f.type === 'student' ? f.levelId : null })))
    done.value = true
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.center { min-height: 100vh; display: grid; place-items: center; padding: 4rem 1rem 1.5rem; }
.card { width: min(720px, 100%); background: var(--surface, #fff); border-radius: 20px; padding: 1.6rem; box-shadow: 0 10px 40px rgba(15, 23, 42, 0.08); }
.card h2 { margin: 0 0 0.3rem; }
h3 { margin: 1.2rem 0 0.5rem; font-size: 1rem; }
.who { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; margin: 1rem 0 0.4rem; }
.who button { border: 2px solid var(--line, #e2e8f0); background: transparent; border-radius: 14px; padding: 0.8rem; display: flex; flex-direction: column; align-items: center; gap: 0.25rem; cursor: pointer; font: inherit; color: inherit; }
.who button i { font-size: 1.4rem; color: var(--p-primary-color); }
.who button small { color: var(--p-text-muted-color); font-size: 0.78rem; text-align: center; }
.who button.on { border-color: var(--p-primary-color); background: color-mix(in srgb, var(--p-primary-color) 7%, transparent); }
.form { display: flex; flex-direction: column; gap: 0.6rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr)); gap: 0.6rem; }
.field { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.88rem; min-width: 0; }
.child { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(120px, 100%), 1fr)) auto; gap: 0.4rem; align-items: center; padding: 0.5rem; border: 1px dashed var(--line, #e2e8f0); border-radius: 12px; }
.child > * { min-width: 0; }
.icon { width: 64px; height: 64px; border-radius: 50%; background: #dcfce7; color: #16a34a; display: grid; place-items: center; font-size: 1.6rem; margin: 0 auto 0.8rem; }
.back { display: inline-flex; gap: 0.4rem; align-items: center; margin-top: 1rem; font-size: 0.9rem; }
</style>
