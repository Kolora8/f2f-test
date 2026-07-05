import { expect, test, type Page } from '@playwright/test'

import { loginByUi, registerUserByApi, uniqueUser } from './helpers/users'

const addBalance = async (page: Page, amount: string) => {
  await page.getByRole('link', { name: 'Transactions' }).click()
  await expect(page).toHaveURL('/transactions')
  await page.getByRole('button', { name: 'Add balance' }).click()
  await page.locator('input[name="balance"]').fill(amount)

  const addBalanceResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/users/balance/add') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  expect((await addBalanceResponse).status()).toBe(200)
}

test.describe('Balance and transfers', () => {
  test('Критический: пользователь пополняет баланс и выполняет перевод по валидному номеру', async ({
    page,
    request,
  }) => {
    const user = uniqueUser('transfer')
    await registerUserByApi(request, user)
    await loginByUi(page, user)

    await expect(page.getByText('Balance: 0').first()).toBeVisible()

    await addBalance(page, '100')
    await expect(page.getByText('Balance: 100').first()).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody tr').first()).toContainText('deposit')
    await expect(page.locator('tbody tr').first()).toContainText('completed')

    await page.getByRole('link', { name: 'Main' }).click()
    await expect(page).toHaveURL('/')
    await page.locator('input[name="phone"]').fill('+7 999 123-45-67')
    await page.locator('input[name="amount"]').fill('25')
    await page.locator('input[name="purpose"]').fill('QA transfer')

    const transferResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/users/transfer') && response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Send' }).click()
    expect((await transferResponse).status()).toBe(200)

    await expect(page.getByText('Transfer completed', { exact: true })).toBeVisible()
    await expect(page.getByText('Transfer completed successfully')).toBeVisible()
    await expect(page.getByText('Balance: 75').first()).toBeVisible()

    await page.getByRole('link', { name: 'Transactions' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(2)
    await expect(page.locator('tbody tr').first()).toContainText('withdrawal')
    await expect(page.locator('tbody tr').first()).toContainText('completed')
    await expect(page.locator('tbody tr').first()).toContainText('25')
    await expect(page.locator('tbody tr').nth(1)).toContainText('deposit')
  })

  test('Высокий: перевод невозможен при недостаточном балансе', async ({ page, request }) => {
    const user = uniqueUser('nofunds')
    await registerUserByApi(request, user)
    await loginByUi(page, user)

    await page.locator('input[name="phone"]').fill('+7 999 123-45-67')
    await page.locator('input[name="amount"]').fill('10')
    await page.locator('input[name="purpose"]').fill('QA transfer')

    const transferResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/users/transfer') && response.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Send' }).click()

    expect((await transferResponse).status()).toBe(400)
    await expect(page.getByText('Transfer failed. Check your balance.')).toBeVisible()
    await expect(page.getByText('Balance: 0').first()).toBeVisible()
    await expect(page.getByText('Transfer completed', { exact: true })).toBeHidden()
  })

  test('Высокий: номер без плюса блокируется клиентской валидацией', async ({ page, request }) => {
    const user = uniqueUser('phone')
    await registerUserByApi(request, user)
    await loginByUi(page, user)

    await page.locator('input[name="phone"]').fill('7 999 123-45-67')
    await page.locator('input[name="amount"]').fill('10')
    await page.locator('input[name="purpose"]').fill('QA transfer')
    await page.getByRole('button', { name: 'Send' }).click()

    await expect(
      page.getByText('Must start with + and country code. Example: +7 999 123-45-67'),
    ).toBeVisible()
    await expect(page.getByText('Transfer completed', { exact: true })).toBeHidden()
  })

  test('Средний: нулевая сумма пополнения не создает транзакцию', async ({ page, request }) => {
    const user = uniqueUser('zerobalance')
    await registerUserByApi(request, user)
    await loginByUi(page, user)

    await page.getByRole('link', { name: 'Transactions' }).click()
    await page.getByRole('button', { name: 'Add balance' }).click()
    await page.locator('input[name="balance"]').fill('0')
    await page.getByRole('button', { name: 'Add', exact: true }).click()

    await expect(page.getByRole('heading', { name: 'Add balance' })).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(0)
    await expect(page.getByText('Balance: 0').first()).toBeVisible()
  })
})
