// Older hosts can serve a rebuilt editor while retaining their cached reducer.
export const hostWarning =
  'This Designer host is outdated. Save your current changes, then restart the host to use new component properties and reset controls.';
export function editProblem(state, op) {
  if (op.kind === 'read' || state.designerProtocol === 1) return '';
  if (['reset', 'sizing', 'discard'].includes(op.kind)) return hostWarning;
  if (op.kind === 'insert' && !['frame', 'text', 'button'].includes(op.type)) return hostWarning;
  if (op.kind === 'patch') {
    const target = state.layers.find((layer) => layer.id === op.id);
    if (target && Object.keys(op.changes).some((key) => !Object.hasOwn(target, key))) return hostWarning;
  }
  return '';
}
