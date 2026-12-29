// The memory capacity of the reservoir of src/esn.js (up to 100 delays, each
// a ridge readout), computed off the main thread so that the page, and the
// home around it, stay responsive meanwhile.
import { memoryCapacity } from './esn-core.js?v=cde06e9';

onmessage = e => {
  const { id, res, p, K } = e.data;
  postMessage({ id, mc: memoryCapacity(res, p, K) });
};
