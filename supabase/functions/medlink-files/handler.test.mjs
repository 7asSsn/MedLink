import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './handler.mjs';

const files = new Map();
const bucket = {
  async upload(path, bytes, options) {
    files.set(path, {data:new Blob([bytes]), user_metadata:options.metadata});
    return {};
  },
  async download(path) { return files.get(path) || {error:true}; },
  async remove([path]) { files.delete(path); return {}; },
  async list(dir) {
    return {data:[...files.keys()].filter(p => p.startsWith(dir+'/')).map(p=>({name:p.split('/').pop()}))};
  },
  async info(path) { return {data:files.get(path)}; }
};
const key = crypto.randomUUID();
const report = key+'-تقرير.pdf';
const photo = 'photo-'+key;
function send(user, operation, id='', body='', type='application/pdf', size=body.length) {
  const headers = {'x-operation':operation,'x-file':encodeURIComponent(id),'content-type':type,'content-length':String(size)};
  if (user) headers.authorization='Bearer '+user;
  return handle(new Request('https://example.test',{method:'POST',headers,body}), async sub=>{
    if (sub==='bad') throw Error();
    return {sub,email_verified:sub!=='pending'};
  },bucket);
}
test('authentication and path validation',async()=>{
  for(const [user,status] of [['',401],['bad',401],['pending',403],['../',403]])
    assert.equal((await send(user,'list')).status,status);
  assert.equal((await send('a','delete',key+'-../file')).status,400);
});
test('reports stay with owner and retain Arabic names',async()=>{
  assert.equal((await send('a','upload',report,'%PDF-test')).status,204);
  assert.deepEqual(await (await send('a','list')).json(),[{id:report,name:'تقرير.pdf'}]);
  assert.deepEqual(await (await send('b','list')).json(),[]);
  assert.equal((await send('b','read',report)).ok,false);
  await send('b','delete',report);
  assert.equal(await (await send('a','read',report)).text(),'%PDF-test');
  await send('a','delete',report);
  assert.equal(files.size,0);
});
test('photo access and invalid payloads',async()=>{
  assert.equal((await send('a','upload',photo,'%PDF-')).status,415);
  assert.equal((await send('a','upload',report,'html')).status,415);
  assert.equal((await send('a','upload',photo,'','image/png',5242881)).status,413);
  const jpeg=Uint8Array.of(255,216,255,0);
  assert.equal((await send('a','upload',photo,jpeg,'image/jpeg')).status,204);
  assert.equal((await send('b','read',photo)).ok,false);
  assert.deepEqual(await (await send('a','read',photo)).bytes(),jpeg);
  await send('a','delete',photo);
  assert.equal(files.size,0);
});
