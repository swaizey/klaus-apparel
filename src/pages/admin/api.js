export const orderStatuses = [
  ['pending', 'Pending'],
  ['confirmed', 'Confirmed'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
]

export const fabricCategories = ['Ankara', 'Kente', 'Adire', 'Lace', 'Plain', 'Other']

export async function adminRequest(path, options = {}) {
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('The admin service returned an invalid response.')
  }
  if (!response.ok) throw new Error(payload.error || 'The admin request failed.')
  return payload
}

export async function postWithCsrf(path, method, data = {}) {
  const challenge = await adminRequest('/auth/csrf')
  return adminRequest(path, {
    method,
    body: JSON.stringify({ ...data, csrfToken: challenge.csrfToken }),
  })
}

export function formatPrice(amount) {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`
}

export function formatDate(value) {
  return new Date(value).toLocaleString('en-NG', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
