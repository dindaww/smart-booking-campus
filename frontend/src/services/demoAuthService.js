const ACCOUNTS_KEY = 'smart-campus.demo.accounts'
const SESSION_KEY = 'smart-campus.demo.session'
const PASSWORD_ITERATIONS = 120_000
const DEMO_AUTH_ENABLED = import.meta.env.DEV

// Preview-only local credential storage; this service is disabled in production.

function normalizeEmail(email) {
  return String(email).trim().toLowerCase()
}

function readAccounts() {
  const rawAccounts = window.localStorage.getItem(ACCOUNTS_KEY)
  if (!rawAccounts) return []

  const accounts = JSON.parse(rawAccounts)
  return Array.isArray(accounts) ? accounts : []
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function hashPassword(password, salt) {
  if (!window.crypto?.subtle) {
    throw new Error('Secure browser crypto is unavailable. Open the app on localhost in a modern browser.')
  }

  const encoder = new TextEncoder()
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PASSWORD_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  )

  return toHex(new Uint8Array(derivedBits))
}

function writeSession(account) {
  const user = {
    id: account.id,
    name: account.name,
    email: account.email,
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  return user
}

function getErrorMessage(error, fallback) {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'There is not enough browser storage available for this demo account.'
  }
  return error?.message || fallback
}

export const demoAuthService = {
  async register({ name, email, password }) {
    if (!DEMO_AUTH_ENABLED) {
      return { success: false, message: 'Demo authentication is only available in development.' }
    }

    try {
      const normalizedEmail = normalizeEmail(email)
      const accounts = readAccounts()
      if (accounts.some((account) => account.email === normalizedEmail)) {
        return { success: false, message: 'An account with this email already exists.' }
      }

      const salt = window.crypto.getRandomValues(new Uint8Array(16))
      const account = {
        id: window.crypto.randomUUID(),
        name: String(name).trim(),
        email: normalizedEmail,
        passwordSalt: toHex(salt),
        passwordHash: await hashPassword(password, salt),
        passwordIterations: PASSWORD_ITERATIONS,
      }

      window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, account]))
      return { success: true, message: 'Account created. Please log in.' }
    } catch (error) {
      return {
        success: false,
        message: getErrorMessage(error, 'The demo account could not be created.'),
      }
    }
  },

  async login({ email, password }) {
    if (!DEMO_AUTH_ENABLED) {
      return { success: false, message: 'Demo authentication is only available in development.' }
    }

    try {
      const normalizedEmail = normalizeEmail(email)
      const account = readAccounts().find((entry) => entry.email === normalizedEmail)
      if (!account) {
        return { success: false, message: 'No demo account was found for this email.' }
      }

      const salt = Uint8Array.from(
        account.passwordSalt.match(/.{2}/g) || [],
        (byte) => Number.parseInt(byte, 16),
      )
      const passwordHash = await hashPassword(password, salt)
      if (passwordHash !== account.passwordHash) {
        return { success: false, message: 'Email or password is incorrect.' }
      }

      return { success: true, user: writeSession(account) }
    } catch (error) {
      return {
        success: false,
        message: getErrorMessage(error, 'The demo sign-in could not be completed.'),
      }
    }
  },

  restoreSession() {
    if (!DEMO_AUTH_ENABLED) return null

    try {
      const session = JSON.parse(window.localStorage.getItem(SESSION_KEY) || 'null')
      if (!session?.id || !session?.email) return null

      const account = readAccounts().find(
        (entry) => entry.id === session.id && entry.email === session.email,
      )
      return account ? { id: account.id, name: account.name, email: account.email } : null
    } catch {
      return null
    }
  },

  logout() {
    window.localStorage.removeItem(SESSION_KEY)
  },
}

export const demoAuthStorageKeys = {
  accounts: ACCOUNTS_KEY,
  session: SESSION_KEY,
}
