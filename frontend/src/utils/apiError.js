const ACCOUNT_SUSPENDED_MESSAGE = 'Your account has been suspended. Please contact the administrator.'

const STATUS_MESSAGES = {
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  419: 'Your session could not be verified. Complete the CAPTCHA again and retry.',
  404: 'The requested record could not be found.',
  409: 'This time conflicts with another booking. Refresh the schedule and try again.',
  422: 'Some submitted details are invalid. Review the form and try again.',
  429: 'Too many requests. Please wait a moment and try again.',
  500: 'The server encountered an error. Please try again shortly.',
}

export function getApiErrorMessage(error, fallback = 'An unexpected error occurred. Please try again.') {
  const data = error?.response?.data

  if (data?.code === 'ACCOUNT_INACTIVE') {
    return data.message || ACCOUNT_SUSPENDED_MESSAGE
  }

  const validationMessage = data?.errors
    ? Object.values(data.errors).flat()[0]
    : null

  if (!error?.response && error?.message === 'Network Error') {
    return 'Unable to reach the server. Check your connection and try again.'
  }

  return validationMessage || data?.message || STATUS_MESSAGES[error?.response?.status] || fallback
}

export function getApiErrorCode(error) {
  return error?.response?.data?.code || ''
}

export { ACCOUNT_SUSPENDED_MESSAGE }
