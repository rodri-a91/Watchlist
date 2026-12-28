import { assert, test } from 'vitest';
import { createRowWriter } from './rowWriter';

interface Row { id: string; n: number; other?: string }
const ok = { error: null };
const fail = { error: { message: 'fallo' } };
const later = <T,>(value: T, ms: number) => new Promise<T>(r => setTimeout(() => r(value), ms));

test('los guardados de una fila llegan en orden aunque el primero sea más lento', async () => {
  const w = createRowWriter<Row>();
  const db: number[] = [];
  const save = (n: number, ms: number) => async () => { await later(null, ms); db.push(n); return ok; };
  await Promise.all([
    w.write({ id: 'a', n: 1 }, { n: 2 }, save(2, 20)),
    w.write({ id: 'a', n: 2 }, { n: 3 }, save(3, 0)),
  ]);
  assert.deepEqual(db, [2, 3]);
});

test('falla el primero y va bien el segundo: no se revierte nada', async () => {
  const w = createRowWriter<Row>();
  const [a, b] = await Promise.all([
    w.write({ id: 'a', n: 1 }, { n: 2 }, () => later(fail, 10)),
    w.write({ id: 'a', n: 2 }, { n: 3 }, () => later(ok, 0)),
  ]);
  assert.deepEqual(a.revert, {});
  assert.deepEqual(b.revert, {});
});

test('fallan los dos: se vuelve al último valor confirmado, no al intermedio', async () => {
  const w = createRowWriter<Row>();
  const [a, b] = await Promise.all([
    w.write({ id: 'a', n: 1 }, { n: 2 }, () => later(fail, 10)),
    w.write({ id: 'a', n: 2 }, { n: 3 }, () => later(fail, 0)),
  ]);
  assert.deepEqual(a.revert, {});
  assert.deepEqual(b.revert, { n: 1 });
});

test('va bien el primero y falla el segundo: se vuelve al primero', async () => {
  const w = createRowWriter<Row>();
  const [, b] = await Promise.all([
    w.write({ id: 'a', n: 1 }, { n: 2 }, () => later(ok, 10)),
    w.write({ id: 'a', n: 2 }, { n: 3 }, () => later(fail, 0)),
  ]);
  assert.deepEqual(b.revert, { n: 2 });
});

test('un cambio en otro campo no impide revertir el que falló', async () => {
  const w = createRowWriter<Row>();
  const [a, b] = await Promise.all([
    w.write({ id: 'a', n: 1, other: 'x' }, { n: 2 }, () => later(fail, 10)),
    w.write({ id: 'a', n: 2, other: 'x' }, { other: 'y' }, () => later(ok, 0)),
  ]);
  assert.deepEqual(a.revert, { n: 1 });
  assert.deepEqual(b.revert, {});
});

test('busy: solo mientras queda algo por guardar', async () => {
  const w = createRowWriter<Row>();
  const p = w.write({ id: 'a', n: 1 }, { n: 2 }, () => later(ok, 5));
  assert.isTrue(w.busy());
  await p;
  assert.isFalse(w.busy());
});
