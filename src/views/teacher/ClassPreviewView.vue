<template>
  <!-- TE20: معاينة القسم كتلميذ — الدروس المفتوحة كما يراها التلاميذ، بمحتواها وواجباتها وتقييماتها ونقاشها.
       المعلم والمحرر يردّان على التعليقات (يراها كل القسم)، والمدير يطّلع على أقسام مدرسته للقراءة فقط. -->
  <div>
    <PageHeader title="معاينة القسم كتلميذ" :subtitle="readOnly ? 'اطّلاع فقط: ترى كل ما يراه تلاميذ القسم، دون إضافة أو تعديل أو حذف.' : 'ترى الدروس كما يراها تلاميذك، وتردّ على تعليقاتهم. ردّك يظهر لكل القسم.'" />
    <div class="bar panel">
      <Select v-model="classId" :options="classOpts" option-label="label" option-value="value" filter placeholder="اختر القسم" class="grow" />
      <span v-if="pv" class="muted small"><i class="pi pi-comments" /> {{ unansweredTotal }} سؤال بلا ردّ من المعلم</span>
    </div>

    <div v-if="pv" class="pv">
      <aside class="panel pv__nav">
        <div class="subs">
          <button v-for="s in pv.subjects" :key="s.id" type="button" class="pill" :class="{ 'is-active': subId === s.id }" @click="pick(s.id)">{{ s.name }}</button>
        </div>
        <ul class="ls">
          <li v-for="l in curSub?.lessons || []" :key="l.id" :class="{ on: lessonId === l.id }" @click="lessonId = l.id">
            <span class="ls__t">{{ l.title }}</span>
            <span class="ls__m">
              <span v-if="l.contents.length" title="محتوى"><i class="pi pi-book" /> {{ l.contents.length }}</span>
              <span v-if="l.activities.length" title="واجبات وتقييمات"><i class="pi pi-pencil" /> {{ l.activities.length }}</span>
              <span v-if="l.comments" :class="{ warn: l.unanswered }" title="تعليقات"><i class="pi pi-comments" /> {{ l.comments }}</span>
            </span>
          </li>
          <li v-if="!curSub?.lessons.length" class="muted">لا دروس مفتوحة لهذا القسم في هذه المادة.</li>
        </ul>
      </aside>

      <section v-if="cur" class="pv__main">
        <div class="panel">
          <h2 class="lt">{{ cur.title }}</h2>
          <h4><i class="pi pi-book" /> المحتوى ({{ cur.contents.length }})</h4>
          <div class="cards">
            <div v-for="c in cur.contents" :key="c.id" class="ci"><i :class="TYPE_ICON[c.type] || 'pi pi-file'" /><div><b>{{ c.title }}</b><small class="muted">{{ c.categoryLabel || '' }}</small></div></div>
            <p v-if="!cur.contents.length" class="muted small">لا محتوى في هذا الدرس.</p>
          </div>
          <h4><i class="pi pi-pencil" /> الواجبات والتقييمات ({{ cur.activities.length }})</h4>
          <div class="cards">
            <div v-for="a in cur.activities" :key="a.id" class="ci"><i :class="a.type === 'homework' ? 'pi pi-pencil' : 'pi pi-check-square'" /><div><b>{{ a.title }}</b><small class="muted">{{ a.due ? `آخر أجل ${new Date(a.due).toLocaleDateString('ar-DZ')}` : '' }}</small></div></div>
            <p v-if="!cur.activities.length" class="muted small">لا واجبات ولا تقييمات.</p>
          </div>
        </div>

        <div class="panel">
          <h4><i class="pi pi-comments" /> نقاش القسم ({{ thread.reduce((n, r) => n + 1 + r.replies.length, 0) }})</h4>
          <form v-if="!readOnly" class="cf" @submit.prevent="post(null)">
            <InputText v-model="draft" placeholder="اكتب تعليقاً للقسم كله..." class="grow" />
            <Button type="submit" icon="pi pi-send" :disabled="!draft.trim()" aria-label="إرسال" />
          </form>
          <div v-for="r in thread" :key="r.id" class="th">
            <div class="cm" :class="r.role"><span class="av">{{ r.author.charAt(0) }}</span><div class="bd"><b>{{ r.author }}</b> <small class="muted">{{ ago(r.at) }}</small><p>{{ r.body }}</p></div></div>
            <div v-for="x in r.replies" :key="x.id" class="cm rp" :class="x.role"><span class="av">{{ x.author.charAt(0) }}</span><div class="bd"><b>{{ x.author }}</b> <small class="muted">{{ ago(x.at) }}</small><p>{{ x.body }}</p></div></div>
            <form v-if="!readOnly" class="cf rp" @submit.prevent="post(r.id)">
              <InputText v-model="replies[r.id]" placeholder="ردّ..." class="grow" size="small" />
              <Button type="submit" icon="pi pi-reply" size="small" text :disabled="!replies[r.id]?.trim()" aria-label="ردّ" />
            </form>
          </div>
          <p v-if="!thread.length" class="muted small">لا تعليقات بعد على هذا الدرس.</p>
        </div>
      </section>
      <section v-else class="panel muted empty">اختر درساً لمعاينته.</section>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import Select from 'primevue/select'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import PageHeader from '@/components/PageHeader.vue'
import { useAuthStore } from '@/stores/auth'
import { useCatalog } from '@/composables/useCatalog'
import { classPreview, lessonThread, postComment } from '@/api/discussion'

const route = useRoute()
const auth = useAuthStore()
const cat = useCatalog()
const toast = useToast()
const TYPE_ICON = { video: 'pi pi-video', pdf: 'pi pi-file-pdf', slides: 'pi pi-desktop', image: 'pi pi-image', audio: 'pi pi-volume-up', link: 'pi pi-link' }
const readOnly = computed(() => auth.role === 'school_manager')
// الأقسام المتاحة: المعلم أقسامه · المحرر أقسام مستوياته · المدير أقسام مدرسته
const classOpts = computed(() => {
  if (auth.role === 'teacher') return cat.classOptions(auth.active.classIds || [])
  if (auth.role === 'editor') { const lv = (auth.active.levels || []).map((l) => l.id); return cat.classOptions().filter((o) => lv.includes(cat.levelOfClass(o.value))) }
  return cat.classOptions().filter((o) => cat.classes.find((c) => c.id === o.value)?.schoolId === auth.active.school?.id)
})
const classId = ref(route.query.class || classOpts.value[0]?.value || null)
const pv = ref(null)
const subId = ref(null)
const lessonId = ref(null)
const thread = ref([])
const draft = ref('')
const replies = reactive({})
const curSub = computed(() => pv.value?.subjects.find((s) => s.id === subId.value))
const cur = computed(() => curSub.value?.lessons.find((l) => l.id === lessonId.value))
const unansweredTotal = computed(() => pv.value?.subjects.reduce((n, s) => n + s.lessons.reduce((m, l) => m + l.unanswered, 0), 0) || 0)
const ago = (d) => { const h = Math.round((Date.now() - new Date(d)) / 36e5); return h < 1 ? 'الآن' : h < 24 ? `منذ ${h} سا` : `منذ ${Math.round(h / 24)} يوم` }
function pick(id) {
  subId.value = id
  lessonId.value = curSub.value?.lessons.find((l) => l.unanswered)?.id || curSub.value?.lessons[0]?.id || null
}
async function load() {
  if (!classId.value) return
  pv.value = await classPreview(classId.value)
  pick(pv.value.subjects.find((s) => s.lessons.some((l) => l.unanswered))?.id || pv.value.subjects[0]?.id)
}
watch(classId, load, { immediate: true })
watch([classId, lessonId], async () => (thread.value = lessonId.value ? await lessonThread(classId.value, lessonId.value) : []), { immediate: true })
async function post(replyTo) {
  const body = replyTo ? replies[replyTo] : draft.value
  try {
    await postComment(classId.value, lessonId.value, auth.person, auth.role, body, replyTo)
    replyTo ? (replies[replyTo] = '') : (draft.value = '')
    thread.value = await lessonThread(classId.value, lessonId.value)
    const l = cur.value
    pv.value = await classPreview(classId.value)
    lessonId.value = l.id
  } catch (e) {
    toast.add({ severity: 'warn', summary: e.message, life: 2500 })
  }
}
</script>

<style scoped>
.bar { display: flex; gap: 0.8rem; align-items: center; flex-wrap: wrap; margin-bottom: 1rem; }
.grow { flex: 1; min-width: 0; }
.small { font-size: 0.85rem; }
.pv { display: grid; grid-template-columns: minmax(0, 300px) minmax(0, 1fr); gap: 1rem; align-items: start; }
.pv__main { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
.subs { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.7rem; }
.pill { border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: 0.3rem 0.75rem; font: inherit; font-size: 0.84rem; cursor: pointer; }
.pill.is-active { background: var(--brand); color: #fff; border-color: var(--brand); }
.ls { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; max-height: 60vh; overflow: auto; }
.ls li { padding: 0.5rem 0.6rem; border-radius: 10px; cursor: pointer; display: flex; flex-direction: column; gap: 0.2rem; }
.ls li:hover { background: var(--bg); }
.ls li.on { background: color-mix(in srgb, var(--brand) 10%, transparent); }
.ls__t { font-weight: 600; font-size: 0.9rem; }
.ls__m { display: flex; gap: 0.6rem; font-size: 0.76rem; color: var(--muted); }
.ls__m .warn { color: #b45309; font-weight: 700; }
.lt { margin: 0 0 0.6rem; font-size: 1.15rem; }
h4 { margin: 0.9rem 0 0.5rem; font-size: 0.95rem; display: flex; gap: 0.4rem; align-items: center; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr)); gap: 0.5rem; }
.ci { display: flex; gap: 0.6rem; align-items: center; border: 1px solid var(--line); border-radius: 12px; padding: 0.55rem 0.7rem; min-width: 0; }
.ci i { color: var(--brand); }
.ci div { display: flex; flex-direction: column; min-width: 0; }
.ci b { font-size: 0.88rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cf { display: flex; gap: 0.4rem; margin-bottom: 0.8rem; }
.cf.rp { margin: 0.3rem 0 0 0; padding-inline-start: 2.6rem; }
.th { border-top: 1px solid var(--line); padding: 0.7rem 0; }
.cm { display: flex; gap: 0.55rem; margin-bottom: 0.4rem; }
.cm.rp { margin-inline-start: 2.6rem; }
.av { width: 32px; height: 32px; border-radius: 50%; background: var(--brand); color: #fff; display: grid; place-items: center; font-weight: 800; flex-shrink: 0; }
.cm.teacher .av, .cm.editor .av { background: #f5a400; }
.bd { flex: 1; background: var(--bg); border-radius: 12px; padding: 0.45rem 0.75rem; min-width: 0; }
.bd p { margin: 0.15rem 0 0; }
.empty { padding: 2rem; text-align: center; }
@media (max-width: 860px) { .pv { grid-template-columns: minmax(0, 1fr); } .ls { max-height: 260px; } }
</style>
