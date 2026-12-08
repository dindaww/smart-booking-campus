import { useCallback, useEffect, useRef, useState } from 'react'
import TurnstileWidget from './TurnstileWidget'

function GoogleMark() {
  return (
    <svg className="provider-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
        transform="translate(0 5)"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 38.1 46.98 31.93 46.98 24.55Z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.2A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"
        transform="translate(0 0) scale(1)"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.9 2.3-8.17 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
      />
    </svg>
  )
}

function AppleMark() {
  return (
    <svg
      className="provider-mark apple-mark"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        d="M16.37 12.58c.02 2.2 1.93 2.93 1.95 2.94-.02.05-.3 1.03-.99 2.04-.6.87-1.22 1.73-2.2 1.75-.96.02-1.27-.56-2.37-.56-1.1 0-1.45.54-2.36.58-.95.03-1.68-.94-2.28-1.8-1.24-1.8-2.19-5.08-.91-7.3.64-1.1 1.78-1.8 3.02-1.82.94-.02 1.83.63 2.4.63.58 0 1.66-.78 2.8-.67.48.02 1.82.2 2.68 1.5-.07.05-1.6.93-1.58 2.71ZM14.53 6.9c.5-.6.83-1.43.74-2.26-.72.03-1.59.48-2.1 1.08-.46.53-.86 1.38-.75 2.18.8.06 1.62-.4 2.11-1Z"
      />
    </svg>
  )
}

function EyeIcon({ visible }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {visible && <path d="m4 4 16 16" />}
    </svg>
  )
}

function AuthModal({
  initialMode = 'login',
  onClose,
  onEmailLogin,
  onRegister,
  onForgotPassword,
  onResetPassword,
  onGoogleLogin,
  onAppleLogin,
  onAuthenticated,
  initialNotice = '',
}) {
  const [mode, setMode] = useState(initialMode)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState(initialNotice)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [providerLoading, setProviderLoading] = useState('')
  const [closing, setClosing] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')

  const dialogRef = useRef(null)
  const emailRef = useRef(null)
  const captchaRef = useRef(null)
  const closeTimer = useRef(null)
  const restoreFocus = useRef(null)
  const requestCloseRef = useRef(() => {})

  useEffect(() => {
    restoreFocus.current = document.activeElement

    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusTimer = window.setTimeout(
      () => emailRef.current?.focus(),
      35,
    )

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        requestCloseRef.current()
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = [
          ...dialogRef.current.querySelectorAll(
            'button:not([disabled]), a[href], input:not([disabled]), iframe',
          ),
        ]

        if (!focusable.length) return

        const first = focusable[0]
        const last = focusable[focusable.length - 1]

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      window.clearTimeout(focusTimer)
      window.clearTimeout(closeTimer.current)

      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = oldOverflow

      if (
        restoreFocus.current instanceof HTMLElement &&
        restoreFocus.current.isConnected
      ) {
        restoreFocus.current.focus()
      }
    }
  }, [])

  const requestClose = useCallback(() => {
    if (closing) return

    setClosing(true)
    closeTimer.current = window.setTimeout(onClose, 180)
  }, [closing, onClose])

  useEffect(() => {
    requestCloseRef.current = requestClose
  }, [requestClose])

  const handleModeChange = (nextMode) => {
    captchaRef.current?.reset()
    setCaptchaToken('')
    setMode(nextMode)
    setErrors({})
    setNotice('')
    setShowPassword(false)
    setShowConfirm(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrors({})
    setNotice('')

    const formElement = event.currentTarget
    const values = Object.fromEntries(new FormData(formElement).entries())
    const email = String(values.email || '').trim()
    const password = String(values.password || '')
    const confirmPassword = String(values.confirmPassword || '')
    const name = String(values.name || '').trim()
    const resetToken = new URLSearchParams(window.location.search).get('token') || ''
    const nextErrors = {}
    const requiresCaptcha = ['login', 'register', 'forgot'].includes(mode)

    if (requiresCaptcha && !captchaToken) {
      setNotice('Complete the CAPTCHA verification before continuing.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (mode === 'register' || mode === 'reset') {
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        nextErrors.password = 'Use at least 8 characters, including letters and numbers.'
      }
      if (confirmPassword !== password) {
        nextErrors.confirmPassword = 'Passwords do not match.'
      }
    } else if (mode === 'login' && password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.'
    }

    if (mode === 'register' && !name) {
      nextErrors.name = 'Full name is required.'
    }

    if (mode === 'reset' && !resetToken) {
      nextErrors.form = 'This reset link is invalid or incomplete. Request a new password reset link.'
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      return
    }

    const handlers = {
      login: onEmailLogin,
      register: onRegister,
      forgot: onForgotPassword,
      reset: onResetPassword,
    }
    const handler = handlers[mode]

    if (!handler) {
      setNotice('This authentication service is not connected.')
      return
    }

    try {
      setIsSubmitting(true)
      let result

      if (mode === 'login') {
        result = await handler({ email, password, captcha_token: captchaToken })
      } else if (mode === 'register') {
        result = await handler({
          name,
          email,
          password,
          password_confirmation: confirmPassword,
          captcha_token: captchaToken,
        })
      } else if (mode === 'forgot') {
        result = await handler(email, captchaToken)
      } else {
        result = await handler({
          token: resetToken,
          email,
          password,
          password_confirmation: confirmPassword,
        })
      }

      if (!result?.success) {
        setNotice(result?.message || 'Your request could not be completed. Please try again.')
        return
      }

      if (mode === 'register') {
        if (result.user && onAuthenticated) {
          setClosing(true)
          closeTimer.current = window.setTimeout(
            () => onAuthenticated(result.user),
            180,
          )
          return
        }
        formElement.reset()
        setMode('login')
        setNotice(result.message || 'Account created successfully. Please log in.')
        return
      }

      if (mode === 'forgot') {
        setNotice(result.message || 'If your email is registered, a password reset link has been sent.')
        return
      }

      if (mode === 'reset') {
        setMode('login')
        setShowPassword(false)
        setShowConfirm(false)
        setNotice(result.message || 'Password reset successfully. You can now sign in.')
        return
      }

      if (result.user && onAuthenticated) {
        setClosing(true)
        closeTimer.current = window.setTimeout(
          () => onAuthenticated(result.user),
          180,
        )
      } else {
        setNotice(result.message || 'Your request was processed successfully.')
      }
    } catch (error) {
      setNotice(error?.message || 'The authentication service could not be reached.')
    } finally {
      setIsSubmitting(false)
      if (requiresCaptcha) {
        captchaRef.current?.reset()
        setCaptchaToken('')
      }
    }
  }

  const handleProviderLogin = async (provider) => {
    setNotice('')

    const handler =
      provider === 'Google' ? onGoogleLogin : onAppleLogin

    if (!handler) {
      setNotice(
        `Sign-in with ${provider} is unavailable because ${provider} OAuth is not configured on the backend.`,
      )
      return
    }

    try {
      setProviderLoading(provider)

      const result = await handler()

      if (result?.user) {
        setClosing(true)

        closeTimer.current = window.setTimeout(
          () => onAuthenticated?.(result.user),
          180,
        )
      } else if (
        result?.success === false ||
        result?.cancelled
      ) {
        setNotice(
          result.message ||
            `Sign in with ${provider} was cancelled or failed.`,
        )
      } else if (result?.message) {
        setNotice(result.message)
      }
    } catch (error) {
      setNotice(
        error?.message ||
          `Sign-in with ${provider} failed or was cancelled.`,
      )
    } finally {
      setProviderLoading('')
    }
  }

  return (
    <div
      className={`auth-overlay${closing ? ' auth-overlay--closing' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          requestClose()
        }
      }}
    >
      <section
        ref={dialogRef}
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        aria-describedby="auth-description"
      >
        <button
          className="auth-close"
          type="button"
          onClick={requestClose}
          aria-label="Close dialog"
        >
          ×
        </button>

        <div className="auth-modal-brand">
          <img
            src="/images/undiksha-logo.png"
            alt="Universitas Pendidikan Ganesha logo"
          />

          <span>
            Smart Campus
            <br />
            <small>ROOM BOOKING</small>
          </span>
        </div>

        <p className="auth-modal-eyebrow">CAMPUS ACCESS</p>

        <h2 id="auth-title">
          {{
            login: 'Welcome Back',
            register: 'Create an Account',
            forgot: 'Forgot Password?',
            reset: 'Reset Password',
          }[mode]}
        </h2>

        <p
          id="auth-description"
          className="auth-modal-description"
        >
          {{
            login: 'Sign in to continue to your campus space.',
            register: 'Create your account to request a campus room.',
            forgot: 'Enter the email address linked to your account. We will send a password reset link if it is registered.',
            reset: 'Choose a new password for your Smart Campus account.',
          }[mode]}
        </p>

        <form
          className="auth-modal-form"
          onSubmit={handleSubmit}
          noValidate
        >
          {mode === 'register' && (
            <label className="auth-field">
              Full Name

              <input
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? 'auth-name-error' : undefined
                }
              />

              {errors.name && (
                <small
                  className="auth-field-error"
                  id="auth-name-error"
                >
                  {errors.name}
                </small>
              )}
            </label>
          )}

          <label className="auth-field">
            Email Address

            <input
              ref={emailRef}
              name="email"
              type="email"
              defaultValue={new URLSearchParams(window.location.search).get('email') || ''}
              autoComplete="email"
              placeholder="name@campus.ac.id"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? 'auth-email-error' : undefined
              }
            />

            {errors.email && (
              <small
                className="auth-field-error"
                id="auth-email-error"
              >
                {errors.email}
              </small>
            )}
          </label>

          {(mode === 'login' || mode === 'register' || mode === 'reset') && (
          <label className="auth-field">
            Password

            <span className="auth-password-wrap">
              <input
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  mode === 'login'
                    ? 'current-password'
                    : 'new-password'
                }
                placeholder="At least 8 characters"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password
                    ? 'auth-password-error'
                    : undefined
                }
              />

              <button
                className="password-toggle"
                type="button"
                onClick={() =>
                  setShowPassword((visible) => !visible)
                }
                aria-label={
                  showPassword ? 'Hide password' : 'Show password'
                }
              >
                <EyeIcon visible={showPassword} />
              </button>
            </span>

            {errors.password && (
              <small
                className="auth-field-error"
                id="auth-password-error"
              >
                {errors.password}
              </small>
            )}
          </label>

          )}

          {mode === 'login' && (
            <button
              className="forgot-password"
              type="button"
              onClick={() => handleModeChange('forgot')}
            >
              Forgot Password?
            </button>
          )}

          {(mode === 'register' || mode === 'reset') && (
            <label className="auth-field">
              Confirm Password

              <span className="auth-password-wrap">
                <input
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={
                    errors.confirmPassword
                      ? 'auth-confirm-error'
                      : undefined
                  }
                />

                <button
                  className="password-toggle"
                  type="button"
                  onClick={() =>
                    setShowConfirm((visible) => !visible)
                  }
                  aria-label={
                    showConfirm
                      ? 'Hide confirmation password'
                      : 'Show confirmation password'
                  }
                >
                  <EyeIcon visible={showConfirm} />
                </button>
              </span>

              {errors.confirmPassword && (
                <small
                  className="auth-field-error"
                  id="auth-confirm-error"
                >
                  {errors.confirmPassword}
                </small>
              )}
            </label>
          )}

          {['login', 'register', 'forgot'].includes(mode) && (
            <TurnstileWidget
              key={mode}
              ref={captchaRef}
              action={mode === 'forgot' ? 'forgot_password' : mode}
              onTokenChange={setCaptchaToken}
            />
          )}

          <button
            className="button button-primary auth-submit"
            type="submit"
            disabled={
              isSubmitting || Boolean(providerLoading) || closing
              || (['login', 'register', 'forgot'].includes(mode) && !captchaToken)
            }
          >
            {isSubmitting
              ? 'Please wait…'
              : ({
                login: 'Sign In',
                register: 'Create Account',
                forgot: 'Send Reset Link',
                reset: 'Save New Password',
              }[mode])}
          </button>
        </form>

        {(mode === 'login' || mode === 'register') && <>
        <div className="auth-divider">
          <span />
          OR
          <span />
        </div>

        <div className="provider-buttons">
          <button
            type="button"
            className="provider-button"
            disabled={
              isSubmitting || Boolean(providerLoading) || closing
            }
            onClick={() => handleProviderLogin('Google')}
          >
            <GoogleMark />

            {providerLoading === 'Google'
              ? 'Connecting…'
              : 'Continue with Google'}
          </button>

          <button
            type="button"
            className="provider-button"
            disabled={
              isSubmitting || Boolean(providerLoading) || closing
            }
            onClick={() => handleProviderLogin('Apple')}
          >
            <AppleMark />

            {providerLoading === 'Apple'
              ? 'Connecting…'
              : 'Continue with Apple'}
          </button>
        </div>
        </>}

        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}

        {(mode === 'login' || mode === 'register') && (
          <p className="auth-mode-switch">
            {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}{' '}
            <button
              type="button"
              disabled={isSubmitting || Boolean(providerLoading)}
              onClick={() => handleModeChange(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        )}

        {(mode === 'forgot' || mode === 'reset') && (
          <p className="auth-mode-switch auth-back-to-login">
            Remembered your password?{' '}
            <button type="button" disabled={isSubmitting} onClick={() => handleModeChange('login')}>
              Back to sign in
            </button>
          </p>
        )}

        {(mode === 'login' || mode === 'register') && (
          <p className="auth-modal-footnote">
            Your account is securely managed by the Smart Campus authentication system.
          </p>
        )}
      </section>
    </div>
  )
}

export default AuthModal
