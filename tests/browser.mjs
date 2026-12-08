import {chromium,expect} from '@playwright/test';
const secret=process.argv.includes('--secret');
const anonymous=secret||process.argv.includes('--anonymous');
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:3000');
 async function login(name){
 await page.getByRole('button',{name:'Đăng nhập'}).click();
 await page.getByLabel('Tài khoản').fill(name);
 await page.getByLabel('Mật khẩu').fill(process.env.DEMO_PASSWORD||'CampusDemo1!');
 await page.locator('form button').click();
 await expect(page.getByRole('button',{name:'Đăng xuất'})).toBeVisible();
 }
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 await login('admin');await click('Tạo cuộc bầu cử');
 if(anonymous)await page.locator('select').selectOption(secret?'secret':'anonymous');
 const name=(anonymous?'Anonymous demo ':'Browser demo ')+Date.now();
 await page.getByLabel('Tên cuộc bầu cử').fill(name);
 await page.locator('textarea').fill('Library\nGarden');
 await click('Lưu bản nháp');await click('Mở bầu cử');
 await expect(page.getByRole('button',{name:'Đóng bầu cử'})).toBeVisible();
 await click('Đăng xuất');await login('student01');await click('Sổ bầu cử');
 await page.getByRole('button').filter({hasText:name}).click();
 let submission;
 if(anonymous){
  await click('Nhận chứng thư ẩn danh');await expect(page.getByRole('status')).toHaveText('Đã cập nhật');
  await page.route(secret?'**/api/secret':'**/api/anonymous',async route=>{
   const payload=route.request().postDataJSON();
   for(const [index,value] of [[4,1],[0,'0x'+'00'.repeat(32)],[3,'0x'+'00'.repeat(256)]]){
    const altered=structuredClone(payload);if(secret){if(index===4)altered.proofs[0].c0='0';else if(index===0)altered.sumC='0';else altered.auth.signature=value;}else altered.args[index]=value;
    const result=await fetch(route.request().url(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(altered)});
    if(result.ok)throw Error('Altered ballot accepted');
   }
   await route.continue();
  });
  page.on('request',req=>{if(req.url().endsWith(secret?'/api/secret':'/api/anonymous'))submission=req});
 }
 await page.getByRole('radio').first().check();await click('Xác nhận bỏ phiếu');
 await expect(page.getByRole('status')).toContainText(/0x[a-f0-9]{64}/);
 if(anonymous){
  const headers=await submission.allHeaders();
  if(headers.cookie||headers.referer||headers.authorization)throw Error('Identifying header');
  const payload=submission.postDataJSON();
  const duplicate=await page.request.post('http://127.0.0.1:3000/api/'+(secret?'secret':'anonymous'),{data:payload,headers:{cookie:''}});
  if(duplicate.ok())throw Error('Duplicate accepted');
  console.log('Anonymous receipt',await page.getByRole('status').innerText());
 }
 const statusText=await page.getByRole('status').innerText();
 const hash=statusText.match(/0x[a-f0-9]{64}/)[0];
 const rpc=await fetch('http://127.0.0.1:8545',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_getTransactionReceipt',params:[hash]})});
 console.log(anonymous?'Anonymous':'Public','cast gas',Number((await rpc.json()).result.gasUsed));
 await click('Đăng xuất');await login('admin');await click('Sổ bầu cử');
 await page.getByRole('button').filter({hasText:name}).click();
 for(const label of ['Đóng bầu cử','Bắt đầu kiểm phiếu','Công bố kết quả'])await click(label);
 await expect(page.getByText('Kết quả chính thức')).toBeVisible();
 await page.setViewportSize({width:390,height:844});
 await expect(page.getByText('1 phiếu',{exact:true})).toBeVisible();
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Mobile overflow');
 console.log('PASS browser admin → student ballot → finalized result; mobile width 390');
}finally{await browser.close()}
