import { expect, test } from '@playwright/test'

import { fillRegistrationForm, loginByUi, registerUserByApi, uniqueUser } from './helpers/users'

test.describe('Auth and profile', () => {
  test('Критический: новый пользователь регистрируется, входит и видит свои данные в профиле', async ({
    page,
  }) => {
    const user = uniqueUser('auth')

    await page.goto('/register')
    await fillRegistrationForm(page, user)
    await page.getByRole('button', { name: 'Register' }).click()

    await expect(page).toHaveURL('/login')
    await expect(page.getByText('Registration successful! Please log in.')).toBeVisible()

    await loginByUi(page, user)
    await page.getByRole('link', { name: 'Profile' }).click()

    await expect(page).toHaveURL('/profile')
    await expect(page.getByText(`Name: ${user.name}`)).toBeVisible()
    await expect(page.getByText(`Surname: ${user.surname}`)).toBeVisible()
    await expect(page.getByText(`Email: ${user.email}`)).toBeVisible()
  })

  test('Высокий: повторная регистрация с существующим email показывает ошибку', async ({
    page,
    request,
  }) => {
    const user = uniqueUser('duplicate')
    await registerUserByApi(request, user)

    await page.goto('/register')
    await fillRegistrationForm(page, user)
    await page.getByRole('button', { name: 'Register' }).click()

    await expect(page).toHaveURL('/register')
    await expect(page.getByText('User with this email already exists')).toBeVisible()
  })

  test('Высокий: неверные учетные данные не авторизуют пользователя', async ({ page }) => {
    await page.goto('/login')
    await page.locator('input[name="email"]').fill(`unknown-${Date.now()}@example.com`)
    await page.locator('input[name="password"]').fill('wrong-password')
    await page.getByRole('button', { name: 'Login' }).click()

    await expect(page).toHaveURL('/login')
    await expect(page.getByText('Login failed')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Profile' })).toBeHidden()
  })

  test('Критический: защищенная страница перенаправляет неавторизованного пользователя на логин', async ({
    page,
  }) => {
    await page.goto('/profile')

    await expect(page).toHaveURL('/login')
    await expect(page.getByRole('heading', { name: 'Login to F2F Bank' })).toBeVisible()
  })
})
