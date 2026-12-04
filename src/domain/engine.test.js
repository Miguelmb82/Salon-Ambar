import { describe, it, expect } from 'vitest';
import { apply, seedState, remaining, position, migrate, validateBackup } from './engine.js';
import { createAdapter } from '../storage/adapter.js';

const clock = () => '2026-12-05T12:00:00.000Z';
const form = { name: 'Ana Pérez', email: 'ana@example.com', serviceId: 'reflejos', days: ['Martes'], slot: 'tarde', comment: '' };
const confirmar = (s, id = 'c1', f = form) => apply(s, { id, type: 'CONFIRMAR', payload: f, expectedRevision: s.revision }, clock);

// Fixture del caso: Color completo (3/3) y una plaza en Alisado.
const fixture = () => seedState();

describe('cupo por servicio y cambio de lista', () => {
  it('mover de alisado a color (completo) falla y deja todo intacto', () => {
    const s = fixture();
    const enr = s.enrollments.find((e) => e.serviceId === 'alisado');
    const r = apply(s, { id: 'm1', type: 'CAMBIAR_LISTA', payload: { code: enr.code, email: enr.email, toServiceId: 'color' }, expectedRevision: 0 }, clock);
    expect(r.ok).toBe(false);
    expect(r.state).toBe(s);
    expect(remaining(s, 'color')).toBe(0);
    expect(remaining(s, 'alisado')).toBe(2);
    expect(s.enrollments.find((e) => e.id === enr.id).serviceId).toBe('alisado');
  });
  it('un cambio válido reserva destino y libera origen en una operación', () => {
    const s = fixture();
    const enr = s.enrollments.find((e) => e.serviceId === 'alisado');
    const r = apply(s, { id: 'm2', type: 'CAMBIAR_LISTA', payload: { code: enr.code, email: enr.email, toServiceId: 'reflejos' }, expectedRevision: 0 }, clock);
    expect(r.ok).toBe(true);
    expect(remaining(r.state, 'reflejos')).toBe(1);
    expect(remaining(r.state, 'alisado')).toBe(3);
    const moved = r.state.enrollments.find((e) => e.id === enr.id);
    expect(moved.code).toBe(enr.code);
    expect(moved.history).toHaveLength(2);
    expect(position(r.state, moved)).toBe(3);
  });
});

describe('comandos', () => {
  it('mismo id y mismos datos produce un solo efecto', () => {
    const a = confirmar(fixture());
    const b = apply(a.state, { id: 'c1', type: 'CONFIRMAR', payload: form, expectedRevision: 0 }, clock);
    expect(b.replay).toBe(true);
    expect(b.state.enrollments).toHaveLength(10);
    expect(b.result).toEqual(a.result);
  });
  it('mismo id con otros datos se rechaza sin escrituras', () => {
    const a = confirmar(fixture());
    const b = apply(a.state, { id: 'c1', type: 'CONFIRMAR', payload: { ...form, name: 'Otra' }, expectedRevision: 1 }, clock);
    expect(b.ok).toBe(false);
    expect(b.state).toBe(a.state);
  });
  it('revisión desactualizada conserva el estado y dice qué falló', () => {
    const s = fixture();
    const r = apply(s, { id: 'x', type: 'CONFIRMAR', payload: form, expectedRevision: 5 }, clock);
    expect(r.ok).toBe(false);
    expect(r.state).toBe(s);
    expect(r.error).toMatch(/Revisión desactualizada/);
  });
  it('el mismo email (espacios y mayúsculas) no se repite en la misma lista', () => {
    const a = confirmar(fixture());
    const b = confirmar(a.state, 'c2', { ...form, email: '  ANA@example.com ' });
    expect(b.ok).toBe(false);
  });
});

describe('persistencia y restauración', () => {
  it('un fallo del adaptador devuelve error sin lanzar', () => {
    const storage = { getItem: () => null, setItem() { throw new Error('cuota'); }, removeItem() {} };
    expect(createAdapter(storage).save(fixture()).ok).toBe(false);
  });
  it('migración v1 a v2 preserva ids y códigos', () => {
    const v1 = [{ id: 'a1', code: 'E-0001', seq: 1, serviceId: 'color', name: 'X', email: 'x@example.com', createdAt: '2026-11-01T10:00:00.000Z' }];
    const s = migrate(v1);
    expect(s.enrollments[0].id).toBe('a1');
    expect(s.nextSeq).toBe(2);
  });
  it('una copia inválida se rechaza completa', () => {
    const s = fixture();
    const bad = { ...s, enrollments: [...s.enrollments, { ...s.enrollments[0], id: 'enr-99' }] };
    expect(validateBackup(bad).ok).toBe(false);
    expect(validateBackup({ foo: 1 }).ok).toBe(false);
  });
});
