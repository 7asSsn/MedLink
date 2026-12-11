import { updateState } from '../state.mjs';
const [root, n] = process.argv.slice(2);
for (let i = 0; i < Number(n); i++) await updateState(root, (s) => { s.counter = (s.counter || 0) + 1; });
