import {test,expect} from '@playwright/test'
test('local photo remains after reload without network upload',async({page:p})=>{
 const uploads=[]
 p.on('request',r=>{if(r.method()==='POST')uploads.push(r.url())})
 await p.goto('/')
 await p.getByText('숙소',{exact:false}).first().click()
 await p.locator('input[type=file]').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:await p.screenshot()})
 await p.getByText('첨부 완료').click()
 await p.reload()
 await expect(p.locator('[data-value="숙소"]')).toContainText('첨부됨')
 await p.locator('[data-value="숙소"]').click()
 await expect(p.locator('dialog img')).toBeVisible()
 await p.getByText('사진 삭제').click()
 await expect(p.locator('[data-value="숙소"]')).toContainText('사진 첨부')
 expect(uploads).toEqual([])
})
