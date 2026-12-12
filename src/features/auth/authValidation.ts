export function validateEmail(email: string): string | null {
  const trimmed = email.trim()
  if (!trimmed) {
    return 'Email address is required.'
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Enter a valid email address.'
  }
  return null
}

export function validatePassword(password: string, minLength = 8): string | null {
  if (!password) {
    return 'Password is required.'
  }
  if (password.length < minLength) {
    return `Password must be at least ${minLength} characters.`
  }
  return null
}

export function validateConfirmPassword(password: string, confirmPassword: string): string | null {
  if (!confirmPassword) {
    return 'Please confirm your password.'
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.'
  }
  return null
}
