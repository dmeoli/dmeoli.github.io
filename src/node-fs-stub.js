// Browser stub for the single node:fs symbol that aima-javascript's probability.js
// imports (readFileSync, used only by readBif/insurance to read a .bif file from
// disk). Those paths are never taken in the browser; this keeps the module from
// failing to load. Mapped in via an import map: {"node:fs": "./src/node-fs-stub.js?v=806bc95"}.
export function readFileSync() {
  throw new Error('readFileSync is not available in the browser (aima-javascript node:fs stub)');
}
export default { readFileSync };
