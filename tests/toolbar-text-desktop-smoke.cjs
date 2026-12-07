const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {_electron}=require('playwright');
const {expect}=require('playwright/test');
const root=path.join(__dirname,'..');
const dispatch=async(app,page,action)=>{
  const handle=await app.browserWindow(page);
  try{await handle.evaluate((w,action)=>w.webContents.send('scratch:command',{action}),action)}
  finally{await handle.dispose()}
};
(async()=>{
 const work=await fs.mkdtemp(path.join(os.tmpdir(),'pico-release-check-'));
 const sample=path.join(work,'literal.txt');
 const original='# not a heading\n**not bold** -- ...\n\tC:\\notes\\é.txt  \n';
 const windows=s=>'\uFEFF'+s.replace(/\n/g,'\r\n');
 await fs.writeFile(sample,windows(original),'utf8');
 const app=await _electron.launch({executablePath:require('electron'),args:[...(process.platform==='linux'?['--no-sandbox','--disable-gpu']:[]),root],env:{...process.env,SCRATCH_TEST_MODE:'1',SCRATCH_TEST_DATA:path.join(work,'data')},timeout:20000});
 try {
  const page=await app.firstWindow();
  page.setDefaultTimeout(8000);
  const errors=[];
  app.on('window', w=>w.on('pageerror',e=>errors.push(e.message)));
  page.on('pageerror',e=>errors.push(e.message));
  const active=page.locator('[data-document-id][aria-hidden="false"]');
  const bar=active.locator('[data-formatting-toolbar]');
  await expect(bar.getByRole('button')).toHaveCount(14);
  await bar.click({button:'right',position:{x:3,y:3}});
  const dlg=page.getByRole('dialog',{name:'Customize Toolbar'});
  await expect(dlg).toBeVisible();
  await dlg.getByRole('textbox',{name:'Search commands'}).fill('Inline Code');
  await dlg.getByRole('option',{name:'Inline Code',exact:true}).click();
  await dlg.getByRole('button',{name:'Add command'}).click();
  await dlg.getByRole('button',{name:'Apply'}).click();
  await expect(bar.getByRole('button')).toHaveCount(15);
  await expect(bar.getByRole('button',{name:/Inline Code/})).toBeVisible();
  // The dialog has one way out without saving: Cancel (1.7.0; it also had a Close button).
  await dispatch(app,page,'customize-toolbar');
  await expect(dlg.getByRole('button',{name:'Close'})).toHaveCount(0);
  await dlg.getByRole('button',{name:'Cancel'}).click();
  await expect(dlg).toHaveCount(0);
  await dispatch(app,page,'customize-toolbar');
  await dlg.getByRole('button',{name:'Reset to default'}).click();
  await dlg.getByRole('button',{name:'Apply'}).click();
  await expect(bar.getByRole('button')).toHaveCount(14);
  await expect(bar.getByRole('button',{name:/Inline Code/})).toHaveCount(0);
  await app.evaluate(({dialog},file)=>{
    dialog.showOpenDialog=async (_w,opts)=>{
      if(!opts.filters.some(x=>x.extensions.includes('txt')))throw Error('Open dialog omits .txt');
      return {canceled:false,filePaths:[file]};
    };
  },sample);
  const opening=app.waitForEvent('window',{timeout:10000});
  await dispatch(app,page,'open');
  const textPage=await opening;
  const text=textPage.getByRole('textbox',{name:'Plain text',exact:true});
  await expect(text).toHaveValue(original);
  await text.fill(original+'# added literally\n');
  await dispatch(app,textPage,'save');
  await expect.poll(async()=>await fs.readFile(sample,'utf8')).toBe(windows(original+'# added literally\n'));
  const closing=textPage.waitForEvent('close',{timeout:10000});
  await textPage.close();
  await closing;
  const reopening=app.waitForEvent('window',{timeout:10000});
  await dispatch(app,page,'open');
  await expect((await reopening).getByRole('textbox',{name:'Plain text',exact:true})).toHaveValue(original+'# added literally\n');
  assert.deepEqual(errors,[]);
  console.log('PASS: launch, default toolbar, add Inline Code, Cancel, reset, Open .txt, literal characters, and Save/reopen preserving UTF-8 BOM plus CRLF.');
 } finally {await app.close();await fs.rm(work,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
