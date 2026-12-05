export interface Interval {
  start: number
  end: number
}

export function intervalsOverlap(first: Interval, second: Interval): boolean {
  return first.start < second.end && first.end > second.start
}

export function normalizeGuestName(name: string): string {
  return name.trim()
}

export function normalizeGuestEmail(email: string): string {
  return email.trim().toLowerCase()
}

export interface GuestFields {
  guestName: string
  guestEmail: string
}

export type ValidationDetails = Partial<Record<keyof GuestFields, string>>

export const GUEST_NAME_MAX_LENGTH = 100
export const GUEST_EMAIL_MIN_LENGTH = 3
export const GUEST_EMAIL_MAX_LENGTH = 254
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateGuestFields({ guestName, guestEmail }: GuestFields): ValidationDetails {
  const details: ValidationDetails = {}
  const normalizedName = normalizeGuestName(guestName)
  const normalizedEmail = normalizeGuestEmail(guestEmail)

  if (normalizedName.length === 0) {
    details.guestName = 'Укажите имя.'
  } else if (normalizedName.length > GUEST_NAME_MAX_LENGTH) {
    details.guestName = 'Имя должно быть не длиннее 100 символов.'
  }

  if (normalizedEmail.length === 0) {
    details.guestEmail = 'Укажите email.'
  } else if (normalizedEmail.length < GUEST_EMAIL_MIN_LENGTH) {
    details.guestEmail = 'Укажите корректный email.'
  } else if (normalizedEmail.length > GUEST_EMAIL_MAX_LENGTH) {
    details.guestEmail = 'Email слишком длинный.'
  } else if (!EMAIL_PATTERN.test(normalizedEmail)) {
    details.guestEmail = 'Укажите корректный email.'
  }

  return details
}
