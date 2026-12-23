import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePath, getPath, setPath, updateList, moveItem } from '../js/path.js';

test('parsePath splits and converts numeric segments', () => {
  assert.deepEqual(parsePath('work.0.highlights'), ['work', 0, 'highlights']);
  assert.throws(() => parsePath(''), /non-empty/);
  assert.throws(() => parsePath('a.__proto__.b'), /Unsafe/);
  assert.throws(() => parsePath('constructor'), /Unsafe/);
});

test('getPath reads nested values and returns undefined for missing ones', () => {
  const obj = { a: { b: [{ c: 1 }] } };
  assert.equal(getPath(obj, 'a.b.0.c'), 1);
  assert.equal(getPath(obj, 'a.x.y'), undefined);
});

test('setPath is immutable and shares untouched branches', () => {
  const obj = { a: { b: [{ c: 1 }, { c: 2 }] }, d: { e: 1 } };
  const next = setPath(obj, 'a.b.1.c', 9);
  assert.equal(obj.a.b[1].c, 2);
  assert.equal(next.a.b[1].c, 9);
  assert.ok(Array.isArray(next.a.b));
  assert.equal(next.d, obj.d);
  assert.equal(next.a.b[0], obj.a.b[0]);
});

test('setPath refuses paths that do not exist', () => {
  assert.throws(() => setPath({ a: {} }, 'a.b.c', 1), /does not exist/);
  assert.throws(() => setPath({ a: [] }, 'a.3', 1), /does not exist/);
});

test('updateList replaces a list with the function result', () => {
  const obj = { list: [1, 2] };
  assert.deepEqual(updateList(obj, 'list', (l) => [...l, 3]).list, [1, 2, 3]);
  assert.deepEqual(obj.list, [1, 2]);
  assert.throws(() => updateList({ x: 1 }, 'x', (l) => l), /Not a list/);
});

test('moveItem moves within bounds and ignores moves past the ends', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 1), ['a', 'c', 'b']);
  const same = ['a', 'b'];
  assert.equal(moveItem(same, 0, -1), same);
  assert.equal(moveItem(same, 1, 2), same);
});
