export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface GuestDraft {
  guestName: string
  guestEmail: string
}

export interface GuestErrors {
  guestName?: string
  guestEmail?: string
}

export function validateGuestName(value: string): string | undefined {
  const name = value.trim()

  if (name === '') {
    return 'Укажите имя.'
  }

  if (name.length > 100) {
    return 'Имя должно быть не длиннее 100 символов.'
  }

  return undefined
}

export function validateGuestEmail(value: string): string | undefined {
  const email = value.trim()

  if (email === '') {
    return 'Укажите email.'
  }

  if (email.length < 3) {
    return 'Укажите корректный email.'
  }

  if (email.length > 254) {
    return 'Email слишком длинный.'
  }

  if (!EMAIL_PATTERN.test(email)) {
    return 'Укажите корректный email.'
  }

  return undefined
}

export function validateGuestDraft(draft: GuestDraft): GuestErrors {
  const errors: GuestErrors = {}
  const nameError = validateGuestName(draft.guestName)
  const emailError = validateGuestEmail(draft.guestEmail)

  if (nameError !== undefined) {
    errors.guestName = nameError
  }

  if (emailError !== undefined) {
    errors.guestEmail = emailError
  }

  return errors
}
