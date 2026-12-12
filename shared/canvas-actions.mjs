/**
 * Removes all canvas actions belonging to the specified strokeId (or the most
 * recent strokeId if omitted) from `actions` in place.
 * Returns the removed strokeId, or null if a single fallback entry was popped.
 */
export function undoLastStroke(actions, strokeId) {
  if (!Array.isArray(actions) || actions.length === 0) return null;

  const lastEntry = actions[actions.length - 1];
  const targetId = strokeId !== undefined && strokeId !== null
    ? strokeId
    : (lastEntry && lastEntry.data ? lastEntry.data.strokeId : undefined);

  if (targetId !== undefined && targetId !== null) {
    let removed = false;
    for (let i = actions.length - 1; i >= 0; i--) {
      const entry = actions[i];
      if (entry && entry.data && entry.data.strokeId === targetId) {
        actions.splice(i, 1);
        removed = true;
      }
    }
    if (removed) return targetId;
  }

  actions.pop();
  return null;
}
