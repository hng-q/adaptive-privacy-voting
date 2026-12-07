import {chromium,expect} from '@playwright/test';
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
 const name='Browser demo '+Date.now();
 await page.getByLabel('Tên cuộc bầu cử').fill(name);
 await page.locator('textarea').fill('Library\nGarden');
 await click('Lưu bản nháp');await click('Mở bầu cử');
 await expect(page.getByRole('button',{name:'Đóng bầu cử'})).toBeVisible();
 await click('Đăng xuất');await login('student01');await click('Sổ bầu cử');
 await page.getByRole('button').filter({hasText:name}).click();
 await page.getByRole('radio').first().check();await click('Xác nhận bỏ phiếu');
 await expect(page.getByRole('status')).toContainText(/0x[a-f0-9]{64}/);
 await click('Đăng xuất');await login('admin');await click('Sổ bầu cử');
 await page.getByRole('button').filter({hasText:name}).click();
 for(const label of ['Đóng bầu cử','Bắt đầu kiểm phiếu','Công bố kết quả'])await click(label);
 await expect(page.getByText('Kết quả chính thức')).toBeVisible();
 await page.setViewportSize({width:390,height:844});
 await expect(page.getByText('1 phiếu',{exact:true})).toBeVisible();
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Mobile overflow');
 console.log('PASS browser admin → student ballot → finalized result; mobile width 390');
}finally{await browser.close()}
