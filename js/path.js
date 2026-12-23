// Small helpers to read and change a nested value by a dotted path such as
// "work.0.highlights". Changes are immutable: a new object is returned and the
// original is left untouched, which keeps undo history simple and reliable.

const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

export function parsePath(path) {
  if (typeof path !== 'string' || path === '') throw new Error('Path must be a non-empty string.');
  return path.split('.').map((part) => {
    if (UNSAFE_KEYS.has(part)) throw new Error(`Unsafe path segment: ${part}`);
    return /^\d+$/.test(part) ? Number(part) : part;
  });
}

export function getPath(obj, path) {
  let cur = obj;
  for (const key of parsePath(path)) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = cur[key];
  }
  return cur;
}

export function setPath(obj, path, value) {
  const keys = parsePath(path);
  const write = (node, i) => {
    const key = keys[i];
    if (node === null || typeof node !== 'object' || !(key in node)) {
      throw new Error(`Path does not exist: ${path}`);
    }
    const copy = Array.isArray(node) ? [...node] : { ...node };
    copy[key] = i === keys.length - 1 ? value : write(node[key], i + 1);
    return copy;
  };
  return write(obj, 0);
}

/** Applies a function to the array found at `path` and stores its result. */
export function updateList(obj, path, fn) {
  const current = getPath(obj, path);
  if (!Array.isArray(current)) throw new Error(`Not a list: ${path}`);
  return setPath(obj, path, fn([...current]));
}

export function moveItem(array, from, to) {
  if (to < 0 || to >= array.length || from < 0 || from >= array.length) return array;
  const copy = [...array];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}
