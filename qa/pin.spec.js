import {test,expect} from '@playwright/test'
test('a place stays in view when its details switch to chat',async({page:p})=>{
 await p.goto('/?view=map')
 await p.getByText('카페',{exact:true}).click()
 const venue=p.locator('#panel article').first()
 const name=await venue.locator('b').first().innerText()
 await venue.getByText('장소 보기',{exact:true}).click()
 await p.locator('#place').getByText('이 장소 더 묻기').click()
 await expect(p.locator('.place-label').filter({hasText:name})).toBeInViewport({ratio:1})
 await p.waitForTimeout(1250)
 await p.screenshot({path:'screens/ux-context.png'})
})
