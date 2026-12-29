import {test,expect} from '@playwright/test'
import {randomUUID} from 'node:crypto'

test('guest registers, books, simulates payment and cancels',async({page})=>{
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('dir','rtl')
  await page.getByRole('button',{name:'English'}).click()
  await expect(page.locator('html')).toHaveAttribute('dir','ltr')
  await page.getByRole('button',{name:'Create account'}).click()
  await page.getByLabel('Username').fill('demo-'+randomUUID())
  await page.getByLabel('Password').fill(randomUUID()+'aA1')
  await page.getByRole('button',{name:'Register',exact:true}).click()
  await expect(page.getByRole('heading',{name:'My stays'})).toBeVisible()
  await page.getByRole('button',{name:'Select',exact:true}).first().click()
  await page.getByLabel('Arrival').fill('2091-02-01')
  await page.getByLabel('Departure').fill('2091-02-03')
  await page.getByRole('button',{name:'Confirm stay'}).click()
  await expect(page.getByRole('status')).toHaveText('Reservation confirmed')
  await page.getByRole('button',{name:'Simulate payment'}).click()
  await expect(page.getByRole('status')).toHaveText('Simulated payment recorded')
  await page.getByRole('button',{name:'Cancel stay'}).click()
  await expect(page.getByRole('status')).toHaveText('Reservation cancelled')
})
