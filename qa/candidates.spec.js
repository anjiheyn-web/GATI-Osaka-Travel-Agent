import {test,expect} from '@playwright/test'
test('partial search lists choices, carries mode and removes stale route while typing',async({page:p})=>{
 await p.goto('/?view=map')
 await p.locator('nav').getByText('길찾기').click()
 const input=p.getByPlaceholder('장소 이름 또는 주소')
 await input.fill('난바')
 await p.getByText('목적지 찾기').click()
 await expect(p.locator('#panel')).toContainText('목적지를 선택해 주세요.')
 await p.getByText('대중교통',{exact:true}).click()
 await p.getByRole('button',{name:/난바 파크스/}).click()
 await expect(input).toHaveValue('난바 파크스')
 const result=p.locator('#panel a[href*="travelmode=transit"]')
 await expect(result).toBeVisible()
 await input.fill('도톤보리')
 await expect(result).toBeHidden()
 await p.getByText('목적지 찾기').click()
 await expect(p.locator('#panel')).toContainText('도톤보리 글리코상')
 await p.waitForTimeout(800)
 await p.screenshot({path:'screens/ux-candidates.png'})
})
test('Korean whitespace and Japanese names resolve to known walkable destinations',async({page:p})=>{
 await p.goto('/?view=map')
 await p.locator('nav').getByText('길찾기').click()
 for(const name of ['오사카 성','大阪城天守閣']){
   await p.getByPlaceholder('장소 이름 또는 주소').fill(name)
   await p.getByText('목적지 찾기').click()
   await expect(p.getByText('도보 경로 보기')).toBeVisible()
 }
})
