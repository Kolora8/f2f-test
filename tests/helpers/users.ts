import { expect, type APIRequestContext, type Page } from '@playwright/test'

export type TestUser = {
  name: string
  surname: string
  email: string
  password: string
}

export const uniqueUser = (prefix = 'qa'): TestUser => {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  return {
    name: `QA${id.slice(-4)}`,
    surname: 'Tester',
    email: `${prefix}-${id}@example.com`,
    password: 'Passw0rd!123',
  }
}

export const registerUserByApi = async (request: APIRequestContext, user: TestUser) => {
  const response = await request.post('/api/auth/register', {
    data: {
      name: user.name,
      surname: user.surname,
      email: user.email,
      password: user.password,
      role: 'user',
    },
  })

  expect(response.status(), await response.text()).toBe(201)
}

export const fillRegistrationForm = async (page: Page, user: TestUser) => {
  await page.locator('input[name="name"]').fill(user.name)
  await page.locator('input[name="surname"]').fill(user.surname)
  await page.locator('input[name="login"]').fill(user.email)
  await page.locator('input[type="password"]').fill(user.password)
}

export const loginByUi = async (page: Page, user: TestUser) => {
  await page.goto('/login')
  await page.locator('input[name="email"]').fill(user.email)
  await page.locator('input[name="password"]').fill(user.password)
  await page.getByRole('button', { name: 'Login' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'Profile' })).toBeVisible()
}
