import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

let turnstileScriptRequest

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile)

  if (!turnstileScriptRequest) {
    turnstileScriptRequest = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      const timeout = window.setTimeout(() => reject(new Error('Turnstile script timed out.')), 15000)

      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.dataset.turnstileApi = 'true'
      script.addEventListener('load', () => {
        window.clearTimeout(timeout)
        if (window.turnstile) resolve(window.turnstile)
        else reject(new Error('Turnstile did not initialize.'))
      }, { once: true })
      script.addEventListener('error', () => {
        window.clearTimeout(timeout)
        reject(new Error('Turnstile script failed to load.'))
      }, { once: true })
      document.head.appendChild(script)
    }).catch((error) => {
      turnstileScriptRequest = null
      throw error
    })
  }

  return turnstileScriptRequest
}

const TurnstileWidget = forwardRef(function TurnstileWidget({ action, onTokenChange }, ref) {
  const containerRef = useRef(null)
  const widgetRef = useRef(null)
  const [loadError, setLoadError] = useState('')
  const [isReady, setIsReady] = useState(false)
  const [retryKey, setRetryKey] = useState(0)
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

  useImperativeHandle(ref, () => ({
    reset() {
      onTokenChange('')
      setLoadError('')
      const widget = widgetRef.current
      if (widget) widget.api.reset(widget.id)
    },
  }), [onTokenChange])

  useEffect(() => {
    if (!siteKey) return undefined
    let active = true
    let widgetId
    let turnstileApi

    loadTurnstileScript()
      .then((api) => {
        if (!active) return
        turnstileApi = api
        widgetId = api.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme: 'auto',
          size: 'flexible',
          callback: (token) => {
            onTokenChange(token)
            setLoadError('')
          },
          'expired-callback': () => {
            onTokenChange('')
            setLoadError('CAPTCHA expired. Please complete it again.')
          },
          'error-callback': () => {
            onTokenChange('')
            setLoadError('CAPTCHA could not be verified. Please try again.')
          },
        })
        widgetRef.current = { api, id: widgetId }
        setIsReady(true)
      })
      .catch(() => {
        if (active) setLoadError('CAPTCHA could not be loaded. Check your connection and retry.')
      })

    return () => {
      active = false
      onTokenChange('')
      if (widgetId && turnstileApi) turnstileApi.remove(widgetId)
      if (widgetRef.current?.id === widgetId) widgetRef.current = null
    }
  }, [action, onTokenChange, retryKey, siteKey])

  const retry = () => {
    const widget = widgetRef.current
    if (widget) {
      onTokenChange('')
      setLoadError('')
      widget.api.reset(widget.id)
    } else {
      setLoadError('')
      setRetryKey((current) => current + 1)
    }
  }

  return (
    <div className="auth-turnstile" aria-label="CAPTCHA verification">
      {siteKey ? (
        <>
          <div ref={containerRef} />
          {!loadError && !isReady && <small className="auth-turnstile-status" role="status">Loading CAPTCHA…</small>}
          {loadError && <div className="auth-turnstile-error" role="alert">
            <small>{loadError}</small>
            <button type="button" onClick={retry}>Retry CAPTCHA</button>
          </div>}
        </>
      ) : (
        <small className="auth-turnstile-error" role="alert">CAPTCHA is unavailable. Please try again later.</small>
      )}
    </div>
  )
})

export default TurnstileWidget
