import {test,expect} from '@playwright/test'
test('live map, walk and forecast',async({page:p})=>{
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('requestfailed',r=>console.log(r.url().split('?')[0],r.failure()))
 await p.goto('/?view=map')
 await p.locator('#clock').click()
 await expect(p.locator('#forecast')).toContainText('°C',{timeout:12000})
 await p.keyboard.press('Escape')
 await p.getByText('카페',{exact:true}).click()
 await p.locator('#panel article').first().getByText('길찾기').click()
 await p.getByText('도보 경로 보기').click()
 await expect(p.locator('#steps')).toContainText('OSRM',{timeout:11000})
 await p.screenshot({path:'screens/walk.png'})
 expect(errors).toEqual([])
})
