import { useRef, useState } from 'react';
import { DAYS, CATALOG_VERSION, apply, remaining, position, validateForm, validateBackup } from './domain/engine.js';
import { createAdapter } from './storage/adapter.js';

// Foto del salón: reemplazar por una propia cambiando esta constante.
const PHOTO = 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1200&q=70';
const adapter = createAdapter();
const money = (n) => '$ ' + n.toLocaleString('es-AR');
const uid = () => Math.random().toString(36).slice(2, 8);
const EMPTY = { name: '', email: '', serviceId: '', days: [], slot: '', comment: '' };
const pick = (d) => ({ name: d.name, email: d.email, serviceId: d.serviceId, days: d.days, slot: d.slot, comment: d.comment });
const I = 'w-full rounded border border-stone-300 bg-white px-3 py-2';
const B = 'rounded bg-amber-800 px-4 py-2 font-medium text-white hover:bg-amber-900 disabled:opacity-50';
const B2 = 'rounded border border-stone-400 px-4 py-2 hover:bg-stone-100';
const E = ({ m }) => (m ? <p role='alert' className='text-sm text-red-700'>{m}</p> : null);

function Fields({ v, set, err, state }) {
  const up = (k, x) => set({ ...v, [k]: x });
  const toggle = (d) => up('days', v.days.includes(d) ? v.days.filter((x) => x !== d) : [...v.days, d]);
  return (
    <div className='grid gap-4'>
      <label className='grid gap-1'>Nombre<input className={I} value={v.name} onChange={(e) => up('name', e.target.value)} /><E m={err.name} /></label>
      <label className='grid gap-1'>Email<input className={I} inputMode='email' value={v.email} onChange={(e) => up('email', e.target.value)} /><E m={err.email} /></label>
      <label className='grid gap-1'>Servicio
        <select className={I} value={v.serviceId} onChange={(e) => up('serviceId', e.target.value)}>
          <option value=''>Elegí un servicio</option>
          {state.services.map((s) => { const full = remaining(state, s.id) === 0; return <option key={s.id} value={s.id} disabled={full}>{s.name}{full ? ' — Lista completa' : ''}</option>; })}
        </select><E m={err.serviceId} />
      </label>
      <fieldset className='grid gap-1'><legend>Días que te sirven</legend>
        <div className='flex flex-wrap gap-3'>{DAYS.map((d) => <label key={d} className='flex items-center gap-1'><input type='checkbox' checked={v.days.includes(d)} onChange={() => toggle(d)} />{d}</label>)}</div><E m={err.days} />
      </fieldset>
      <fieldset className='grid gap-1'><legend>Franja</legend>
        <div className='flex gap-4'>{['mañana', 'tarde'].map((s) => <label key={s} className='flex items-center gap-1'><input type='radio' name='slot' checked={v.slot === s} onChange={() => up('slot', s)} />{s[0].toUpperCase() + s.slice(1)}</label>)}</div><E m={err.slot} />
      </fieldset>
      <label className='grid gap-1'>Comentario (opcional)<textarea className={I} rows={3} value={v.comment} onChange={(e) => up('comment', e.target.value)} /><span className='text-xs text-stone-500'>{v.comment.length}/300</span><E m={err.comment} /></label>
    </div>
  );
}

export default function App() {
  const [state, setState] = useState(() => adapter.load());
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [draft, setDraft] = useState(null);
  const [done, setDone] = useState(null);
  const [notice, setNotice] = useState(null);
  const [mv, setMv] = useState({ code: '', email: '', to: '' });
  const [mvMsg, setMvMsg] = useState(null);
  const [pending, setPending] = useState(null);
  const formRef = useRef(null);
  const svcName = (id) => state.services.find((s) => s.id === id)?.name;

  function persist(next) {
    const r = adapter.save(next);
    setNotice(r.ok ? null : 'No pudimos guardar en este navegador (' + r.error + '). Tus datos siguen en pantalla, pero se perderán al recargar.');
  }
  function run(cmd) {
    const r = apply(state, cmd);
    if (r.ok && !r.replay) { setState(r.state); persist(r.state); }
    return r;
  }
  function submit(e) {
    e.preventDefault();
    const errs = validateForm(form, state);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setDone(null);
    setDraft({ id: 'draft-' + uid(), catalogVersion: CATALOG_VERSION, updatedAt: new Date().toISOString(), ...form });
  }
  function confirm() {
    const errs = validateForm(draft, state);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const r = run({ id: 'cmd-' + draft.id, type: 'CONFIRMAR', payload: pick(draft), expectedRevision: state.revision });
    if (!r.ok) { setNotice(r.error); return; }
    const enr = r.state.enrollments.find((x) => x.code === r.result.code);
    setDone({ code: enr.code, service: svcName(enr.serviceId), pos: position(r.state, enr) });
    setDraft(null); setForm(EMPTY); setErrors({});
  }
  function back() { setForm(pick(draft)); setDraft(null); }
  function change(e) {
    e.preventDefault();
    const r = run({ id: 'cmd-' + uid(), type: 'CAMBIAR_LISTA', payload: { code: mv.code.trim().toUpperCase(), email: mv.email, toServiceId: mv.to }, expectedRevision: state.revision });
    if (!r.ok) return setMvMsg({ ok: false, text: r.error });
    const enr = r.state.enrollments.find((x) => x.code === r.result.code);
    setMvMsg({ ok: true, text: 'Listo: pasaste a ' + svcName(enr.serviceId) + ' y quedaste en el lugar ' + position(r.state, enr) + '.' });
  }
  function exportJson() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    a.download = 'salon-ambar-copia.json';
    a.click();
  }
  async function pickFile(e) {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { setPending(validateBackup(JSON.parse(await f.text()))); } catch { setPending({ ok: false, errors: ['El archivo no es un JSON válido.'] }); }
  }
  function restore() { setState(pending.state); persist(pending.state); setPending(null); }
  function reset() { const s = adapter.reset(); setState(s); persist(s); setDone(null); setMvMsg(null); }

  const svc = draft && state.services.find((s) => s.id === draft.serviceId);
  return (
    <div className='mx-auto max-w-3xl px-4 pb-16'>
      <header className='flex items-center justify-between py-5'>
        <h1 className='font-serif text-2xl font-bold text-amber-900'>Salón Ámbar</h1>
        <button className={B} onClick={() => formRef.current.scrollIntoView({ behavior: 'smooth' })}>Anotarme</button>
      </header>
      {notice && <p role='alert' className='mb-4 rounded border border-red-300 bg-red-50 p-3 text-red-800'>{notice}</p>}
      <img src={PHOTO} alt='Interior del salón' className='mb-4 h-48 w-full rounded object-cover' onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      <section className='mb-8 grid gap-3'>
        <p>Somos una peluquería de barrio con más de quince años en el oficio. Trabajamos mucho color, reflejos y balayage, y hacemos alisado sin formol con productos de buena calidad y tiempos honestos.</p>
        <p>Como los servicios largos tienen la agenda llena, armamos una lista de espera por servicio: te anotás, te damos un código y te mostramos tu lugar en la fila, en orden de llegada.</p>
      </section>
      <section className='mb-8'>
        <h2 className='mb-3 text-xl font-semibold'>Servicios</h2>
        <div className='grid gap-3 sm:grid-cols-2'>
          {state.services.map((s) => { const left = remaining(state, s.id); return (
            <article key={s.id} aria-disabled={left === 0} className={'rounded border bg-white p-4 ' + (left === 0 ? 'opacity-60' : '')}>
              <h3 className='font-semibold'>{s.name}</h3>
              <p className='text-sm text-stone-600'>{Math.floor(s.min / 60)} h {s.min % 60 ? (s.min % 60) + ' min' : ''} · desde {money(s.price)}</p>
              <p className='mt-2 font-medium text-amber-900'>{left === 0 ? 'Lista completa' : 'Quedan ' + left + (left === 1 ? ' lugar' : ' lugares')}</p>
            </article>); })}
        </div>
      </section>
      <section className='mb-8 rounded bg-amber-100 p-4'>
        <h2 className='mb-1 text-xl font-semibold'>Horarios</h2>
        <p>Martes a viernes de 9 a 19 h · Sábados de 9 a 14 h. Domingo y lunes cerrado.</p>
      </section>
      <section ref={formRef} className='mb-8'>
        <h2 className='mb-3 text-xl font-semibold'>{draft ? 'Revisá tu inscripción' : 'Anotate en la lista de espera'}</h2>
        {done && <p role='status' className='mb-4 rounded border border-green-300 bg-green-50 p-3 text-green-900'>¡Listo! Tu código es <b>{done.code}</b>. Quedaste en el lugar <b>{done.pos}</b> de la lista de {done.service}.</p>}
        {draft ? (
          <div className='grid gap-4'>
            <p className='text-xs text-stone-500'>Borrador {draft.id} · catálogo v{draft.catalogVersion} · actualizado {new Date(draft.updatedAt).toLocaleTimeString('es-AR')}. No ocupa lugar hasta que confirmes.</p>
            <Fields v={draft} set={(d) => setDraft({ ...d, updatedAt: new Date().toISOString() })} err={errors} state={state} />
            {svc && <p>Importe de ejemplo: <b>{money(svc.price)}</b> · {svc.min} min</p>}
            <div className='flex gap-3'><button className={B2} onClick={back}>Volver</button><button className={B} onClick={confirm}>Confirmar</button></div>
          </div>
        ) : (
          <form noValidate onSubmit={submit} className='grid gap-4'>
            <Fields v={form} set={setForm} err={errors} state={state} />
            <button className={B}>Revisar y enviar</button>
          </form>
        )}
      </section>
      <section className='mb-8'>
        <h2 className='mb-3 text-xl font-semibold'>Ya estoy anotada/o: cambiar de lista</h2>
        <form onSubmit={change} className='grid gap-3'>
          <input className={I} placeholder='Código (E-0001)' value={mv.code} onChange={(e) => setMv({ ...mv, code: e.target.value })} />
          <input className={I} placeholder='Tu email' value={mv.email} onChange={(e) => setMv({ ...mv, email: e.target.value })} />
          <select className={I} value={mv.to} onChange={(e) => setMv({ ...mv, to: e.target.value })}>
            <option value=''>Pasar a…</option>
            {state.services.map((s) => <option key={s.id} value={s.id}>{s.name}{remaining(state, s.id) === 0 ? ' — Lista completa' : ''}</option>)}
          </select>
          <button className={B}>Cambiar de lista</button>
          {mvMsg && <p role={mvMsg.ok ? 'status' : 'alert'} className={mvMsg.ok ? 'text-green-800' : 'text-red-700'}>{mvMsg.text}</p>}
        </form>
      </section>
      <footer className='border-t pt-4 text-sm'>
        <p className='mb-2 text-stone-600'>Demo con datos guardados solo en este navegador.</p>
        <div className='flex flex-wrap gap-2'>
          <button className={B2} onClick={exportJson}>Exportar copia JSON</button>
          <label className={B2 + ' cursor-pointer'}>Restaurar copia<input type='file' accept='application/json' className='hidden' onChange={pickFile} /></label>
          <button className={B2} onClick={reset}>Reiniciar datos de ejemplo</button>
        </div>
        {pending && (pending.ok
          ? <div className='mt-3 rounded border p-3'><p>Copia válida: {pending.state.enrollments.length} inscripciones. Se reemplazarán los datos actuales.</p><div className='mt-2 flex gap-2'><button className={B} onClick={restore}>Confirmar restauración</button><button className={B2} onClick={() => setPending(null)}>Cancelar</button></div></div>
          : <div className='mt-3 rounded border border-red-300 bg-red-50 p-3 text-red-800'><p>Copia inválida, no se restauró nada:</p><ul className='list-disc pl-5'>{pending.errors.map((m, i) => <li key={i}>{m}</li>)}</ul><button className={B2 + ' mt-2'} onClick={() => setPending(null)}>Cerrar</button></div>)}
      </footer>
    </div>
  );
}
