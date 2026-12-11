#!/usr/bin/env node
// Mock keep-awake: honours -t <secs> and -w <pid> like macOS caffeinate; portable to Linux CI.
const a = process.argv.slice(2);
const t = a.includes('-t') ? Number(a[a.indexOf('-t') + 1]) : 0;
const w = a.includes('-w') ? Number(a[a.indexOf('-w') + 1]) : 0;
const end = t ? Date.now() + t * 1000 : Infinity;
setInterval(() => {
  if (Date.now() > end) process.exit(0);
  if (w) { try { process.kill(w, 0); } catch (e) { if (e.code === 'ESRCH') process.exit(0); } }
}, 200);
