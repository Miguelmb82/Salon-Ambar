// Motor de dominio: funciones puras, sin DOM ni localStorage.
export const KEY = 'peluqueria-lista-espera:v2';
export const CATALOG_VERSION = 1;
export const DAYS = ['Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Servicios, duración (min), precio de ejemplo (ARS) y tope de cada lista.
export const SERVICES = [
  { id: 'color', name: 'Color completo', min: 180, price: 48000, cap: 3 },
  { id: 'reflejos', name: 'Reflejos', min: 210, price: 62000, cap: 4 },
  { id: 'alisado', name: 'Alisado sin formol', min: 240, price: 75000, cap: 3 },
  { id: 'balayage', name: 'Balayage', min: 270, price: 85000, cap: 3 },
  { id: 'cortecolor', name: 'Corte y color', min: 150, price: 52000, cap: 4 },
];

const SEED = [
  ['color', 'Lucía Fernández'], ['color', 'Martina Gómez'], ['color', 'Julieta Ríos'],
  ['reflejos', 'Camila Díaz'], ['reflejos', 'Paula Sosa'], ['alisado', 'Romina Acosta'],
  ['balayage', 'Florencia Paz'], ['balayage', 'Valentina Luna'], ['cortecolor', 'Agustina Molina'],
];
const slug = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ /g, '.');
const code = (n) => 'E-' + String(n).padStart(4, '0');

export const normEmail = (e) => (e || '').replace(/\s+/g, '').toLowerCase();

export function seedState() {
  const enrollments = SEED.map(([serviceId, name], i) => {
    const t = new Date(Date.parse('2026-11-16T10:00:00Z') + i * 86400000).toISOString();
    return {
      id: 'enr-' + (i + 1), code: code(i + 1), seq: i + 1, serviceId, name,
      email: slug(name) + '@example.com', days: ['Martes', 'Jueves'], slot: i % 2 ? 'tarde' : 'mañana',
      comment: '', createdAt: t, listedAt: t, history: [{ type: 'alta', at: t, serviceId }],
    };
  });
  return { schemaVersion: 2, revision: 0, services: SERVICES, enrollments, adjustments: [], processed: {}, nextSeq: 10 };
}

// Lugares restantes: derivados de inscripciones activas y tope.
export const remaining = (s, id) => s.services.find((x) => x.id === id).cap - s.enrollments.filter((e) => e.serviceId === id).length;

export function position(s, enr) {
  const list = s.enrollments.filter((e) => e.serviceId === enr.serviceId)
    .sort((a, b) => a.listedAt.localeCompare(b.listedAt) || a.seq - b.seq);
  return list.findIndex((e) => e.id === enr.id) + 1;
}

export function validateForm(f, s) {
  const e = {};
  const n = (f.name || '').trim();
  if (n.length < 2 || n.length > 60) e.name = 'Ingresá tu nombre (de 2 a 60 caracteres).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail(f.email))) e.email = 'Ingresá un email válido.';
  if (!f.serviceId || !s.services.some((x) => x.id === f.serviceId)) e.serviceId = 'Elegí un servicio.';
  if (!f.days || !f.days.length || f.days.some((d) => !DAYS.includes(d))) e.days = 'Elegí al menos un día, de martes a sábado.';
  if (!['mañana', 'tarde'].includes(f.slot)) e.slot = 'Elegí una franja.';
  if ((f.comment || '').length > 300) e.comment = 'Máximo 300 caracteres.';
  return e;
}

function checkSlot(s, serviceId, email) {
  const sv = s.services.find((x) => x.id === serviceId);
  if (!sv) return 'El servicio no existe.';
  const list = s.enrollments.filter((e) => e.serviceId === serviceId);
  if (list.length >= sv.cap) return sv.name + ': Lista completa.';
  if (list.some((e) => normEmail(e.email) === normEmail(email))) return 'Ese email ya está anotado en ' + sv.name + '.';
  return null;
}

const reject = (state, error) => ({ ok: false, state, error });

// Aplica un comando de forma atómica: o confirma todo o devuelve el MISMO estado sin escrituras.
export function apply(state, cmd, clock = () => new Date().toISOString()) {
  const hash = JSON.stringify([cmd.type, cmd.payload]);
  const prev = state.processed[cmd.id];
  if (prev) return prev.hash === hash ? { ok: true, replay: true, state, result: prev.result } : reject(state, 'El id de comando ya se usó con otros datos.');
  if (cmd.expectedRevision !== state.revision) return reject(state, 'Revisión desactualizada: se esperaba ' + cmd.expectedRevision + ' y la actual es ' + state.revision + '.');
  const at = clock();
  let enrollments = state.enrollments, result, nextSeq = state.nextSeq;
  if (cmd.type === 'CONFIRMAR') {
    const f = cmd.payload;
    const errs = validateForm(f, state);
    if (Object.keys(errs).length) return reject(state, 'Datos inválidos: ' + Object.values(errs).join(' '));
    const err = checkSlot(state, f.serviceId, f.email);
    if (err) return reject(state, err);
    const e = { id: 'enr-' + nextSeq, code: code(nextSeq), seq: nextSeq, serviceId: f.serviceId, name: f.name.trim(), email: f.email.trim(), days: f.days, slot: f.slot, comment: (f.comment || '').trim(), createdAt: at, listedAt: at, history: [{ type: 'alta', at, serviceId: f.serviceId, commandId: cmd.id }] };
    enrollments = [...enrollments, e];
    nextSeq += 1;
    result = { code: e.code, serviceId: e.serviceId };
  } else if (cmd.type === 'CAMBIAR_LISTA') {
    const { code: c, email, toServiceId } = cmd.payload;
    const cur = enrollments.find((x) => x.code === c && normEmail(x.email) === normEmail(email));
    if (!cur) return reject(state, 'No encontramos esa inscripción: código y email deben coincidir.');
    if (cur.serviceId === toServiceId) return reject(state, 'Ya estás en esa lista.');
    // Revalida el cupo destino (el origen siempre tiene la plaza que se libera).
    const err = checkSlot(state, toServiceId, cur.email);
    if (err) return reject(state, err);
    enrollments = enrollments.map((x) => x === cur ? { ...x, serviceId: toServiceId, listedAt: at, history: [...x.history, { type: 'cambio_lista', at, from: cur.serviceId, to: toServiceId, commandId: cmd.id }] } : x);
    result = { code: c, serviceId: toServiceId };
  } else return reject(state, 'Comando desconocido.');
  return { ok: true, result, state: { ...state, revision: state.revision + 1, enrollments, nextSeq, processed: { ...state.processed, [cmd.id]: { hash, result } } } };
}

// v1 era un array plano de inscripciones sin revisión ni historial. Conserva ids y códigos.
export function migrate(data) {
  if (Array.isArray(data)) {
    const enrollments = data.map((r) => ({ ...r, listedAt: r.listedAt || r.createdAt, history: r.history || [{ type: 'alta', at: r.createdAt, serviceId: r.serviceId }] }));
    return { schemaVersion: 2, revision: 0, services: SERVICES, enrollments, adjustments: [], processed: {}, nextSeq: Math.max(0, ...enrollments.map((e) => e.seq || 0)) + 1 };
  }
  return data;
}

// Valida una copia completa ANTES de restaurarla; no hay restauración parcial.
export function validateBackup(data) {
  let s;
  try { s = migrate(data); if (s.schemaVersion !== 2 || !Array.isArray(s.enrollments) || !Array.isArray(s.services)) throw new Error(); } catch { return { ok: false, errors: ['Formato no reconocido.'] }; }
  const errors = [], ids = new Set(), pairs = new Set();
  for (const e of s.enrollments) {
    if (!e.id || ids.has(e.id)) errors.push('Id repetido o ausente: ' + e.id);
    ids.add(e.id);
    if (!s.services.some((x) => x.id === e.serviceId)) errors.push(e.code + ': servicio inexistente.');
    const k = e.serviceId + '|' + normEmail(e.email);
    if (pairs.has(k)) errors.push(e.code + ': email duplicado en la misma lista.');
    pairs.add(k);
  }
  for (const sv of s.services) if (s.enrollments.filter((e) => e.serviceId === sv.id).length > sv.cap) errors.push(sv.name + ': supera el tope.');
  return errors.length ? { ok: false, errors } : { ok: true, errors: [], state: s };
}
