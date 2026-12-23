// Undo and redo history. States are stored as JSON snapshots, so a change to
// the live object can never alter a saved step.

export function createHistory(initial, { limit = 100 } = {}) {
  let past = [];
  let future = [];
  let present = JSON.stringify(initial);

  return {
    get canUndo() {
      return past.length > 0;
    },
    get canRedo() {
      return future.length > 0;
    },
    get size() {
      return past.length;
    },

    /** Records a new state. Returns false when nothing changed. */
    push(state) {
      const next = JSON.stringify(state);
      if (next === present) return false;
      past.push(present);
      if (past.length > limit) past = past.slice(past.length - limit);
      present = next;
      future = [];
      return true;
    },

    undo() {
      if (!past.length) return null;
      future.push(present);
      present = past.pop();
      return JSON.parse(present);
    },

    redo() {
      if (!future.length) return null;
      past.push(present);
      present = future.pop();
      return JSON.parse(present);
    },

    reset(state) {
      past = [];
      future = [];
      present = JSON.stringify(state);
    },
  };
}
