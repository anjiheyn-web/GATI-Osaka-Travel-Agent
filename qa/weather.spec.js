import {test,expect} from '@playwright/test'
test('weather details and rain alternatives',async({page:p})=>{
 await p.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{current:{time:'2027-02-02T09:00',temperature_2m:12,wind_speed_10m:8,precipitation:0},minutely_15:{precipitation:[0,0.5,0.7,0]}}}))
 await p.goto('/?view=map')
 await p.locator('#clock').click()
 await expect(p.locator('dialog')).toContainText('12°C')
 await expect(p.locator('dialog')).toContainText('강수 예상')
 await p.getByText('실내 장소 추천').click()
 await expect(p.locator('#chat')).toContainText('실내')
})
