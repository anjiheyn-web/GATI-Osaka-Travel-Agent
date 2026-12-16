import { test, expect } from '@playwright/test'

test('schedule without a trip offers a browsable calendar and returns to home to register', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-12-31T15:30:00Z'))
  await page.goto('/?view=map')
  await page.locator('nav').getByText('일정').click()
  const panel = page.locator('#panel')
  await expect(panel).toContainText('날짜를 선택해 일정을 확인하세요.')
  const toggle = panel.getByText('달력으로 날짜 선택')
  await toggle.click()
  await expect(panel).toContainText('2028년 1월')
  await panel.getByRole('button', { name: '이전 달' }).click()
  await expect(panel).toContainText('2027년 12월')
  await panel.getByRole('button', { name: '다음 달' }).click()
  await panel.getByText('21', { exact: true }).click()
  await expect(panel).toContainText('2028년 1월 21일 금요일')
  await expect(panel).toContainText('등록된 일정이 없어요.')
  await page.screenshot({ path: 'screens/calendar-empty.png' })
  await toggle.click()
  await expect(panel.getByText('21', { exact: true })).toBeHidden()
  await panel.getByText('여행 등록하기').click()
  await expect(page.locator('#home')).toBeVisible()
  await expect(page.locator('dialog')).toContainText('여행 기간')
})

test('mobile leap day selection opens the matching day for viewing and adding', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('gati', JSON.stringify({
    start: '2028-01-31', end: '2028-03-01', profile: {}, messages: [], saved: [],
    events: [{ id: 'trip-1', name: '오사카성', date: '2028-02-29', time: '11:00', type: '방문' }],
  })))
  await page.goto('/?view=map')
  await page.getByLabel('메뉴', { exact: true }).click()
  await page.locator('nav').getByText('일정').click()
  const panel = page.locator('#panel')
  await panel.getByText('달력으로 날짜 선택').click()
  await panel.getByRole('button', { name: '다음 달' }).click()
  await panel.getByText('29', { exact: true }).click()
  await expect(panel).toContainText('2028년 2월 29일 화요일')
  await expect(panel.locator('article')).toContainText('오사카성')
  await page.screenshot({ path: 'screens/calendar-mobile.png' })
  await panel.getByText('일정 추가', { exact: true }).click()
  await expect(page.getByLabel('방문 날짜')).toHaveValue('2028-02-29')
})
