const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {validateToolbar,parseToolbar,serializeToolbar}=require('../desktop/toolbar-config.cjs');
const layouts=require('../desktop/toolbar-layouts.json');
const {createStore,readDocument,writeDocument}=require('../desktop/store.cjs');
test('1.6 default toolbar follows the supplied order and separators',()=>{
 assert.deepEqual(layouts.default,['save','open','separator','bold','italic','separator','heading-1','heading-2','heading-3','separator','bullet','numbered','quote','separator','link','image','table','separator','find']);
 assert.equal(layouts.default.filter(id=>layouts.commands.includes(id)).length,14);
});
test('all presets round trip through versioned portable JSON',()=>{
 for(const items of Object.values(layouts.presets)) assert.deepEqual(parseToolbar(serializeToolbar(items)),items);
 assert.deepEqual(validateToolbar(['separator','space','bold','separator','space']),['separator','space','bold','separator','space']);
 assert.deepEqual(validateToolbar([]),[]);
});
test('unknown, duplicate, oversized and malformed layouts are rejected',()=>{
 for(const items of [['bold','bold'],['constructor'],[{}],null,Array(129).fill('space')]) assert.throws(()=>validateToolbar(items));
 for(const value of ['{broken','{}','{"format":"PicoMarQ-toolbar","version":2,"items":[]}']) assert.throws(()=>parseToolbar(value));
});
test('toolbar preferences persist independently of appearance; corrupt toolbar falls back',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'picomarq-toolbar-'));
 try {const store=createStore(dir);await store.load(); await store.update({settings:{theme:{mode:'dark'},toolbarLayout:['code-block','space','find']}});const state=await createStore(dir).load();assert.deepEqual(state.settings.toolbarLayout,['code-block','space','find']);assert.equal(state.settings.theme.mode,'dark');await store.update({settings:{theme:{mode:'dark'},toolbarLayout:['invalid']}});const recovered=await createStore(dir).load();assert.equal(recovered.settings.toolbarLayout,undefined);assert.equal(recovered.settings.theme.mode,'dark');}finally{await fs.rm(dir,{recursive:true,force:true})}
});
test('plain text preserves literal Markdown, whitespace, UTF-8 BOM and CRLF',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'picomarq-txt-'));
 try {const file=path.join(dir,'draft.TXT');const raw='\uFEFF# heading\r\n**literal**\r\n\tIndented  \r\n';await fs.writeFile(file,raw);const doc=await readDocument(file);assert.equal(doc.content,'# heading\n**literal**\n\tIndented  \n');await writeDocument(file,doc.content,doc.content);assert.equal(await fs.readFile(file,'utf8'),raw);const next=doc.content+'é\n';await writeDocument(file,next,doc.content);assert.equal(await fs.readFile(file,'utf8'),raw+'é\r\n');assert.equal((await writeDocument(file,'overwrite',doc.content)).conflict,true);}finally{await fs.rm(dir,{recursive:true,force:true})}
});
test('new plain text is UTF-8 and non-UTF-8 files are not silently corrupted',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'picomarq-txt-'));
 try{const file=path.join(dir,'new.txt');await writeDocument(file,'a\n# literal\n');assert.equal(await fs.readFile(file,'utf8'),'a\n# literal\n');await fs.writeFile(file,Buffer.from([0xff,0xfe,0x00,0x00]));await assert.rejects(readDocument(file));await assert.rejects(writeDocument(file,'new'));assert.deepEqual(await fs.readFile(file),Buffer.from([0xff,0xfe,0x00,0x00]));}finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('upgrade replaces the former default once and retains a custom toolbar',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'picomarq-layout-upgrade-'));
 try {
  const name=path.join(dir,'session.json');
  const load=async settings=>{
   await fs.writeFile(name,JSON.stringify({version:1,documents:[],settings}));
   return (await createStore(dir).load()).settings;
  };
  assert.equal((await load({toolbarLayout:layouts.presets.Prose})).toolbarLayout,undefined);
  assert.deepEqual((await load({toolbarLayout:['find','space','save']})).toolbarLayout,['find','space','save']);
  assert.deepEqual((await load({toolbarDefaultsVersion:2,toolbarLayout:layouts.presets.Prose})).toolbarLayout,layouts.presets.Prose);
 } finally { await fs.rm(dir,{recursive:true,force:true}); }
});
