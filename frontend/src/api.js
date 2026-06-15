const API_BASE = 'http://localhost:8000/api/v1'

function buildHealthQuery(subscriptionIds, options = {}) {
  const params = new URLSearchParams()

  if (subscriptionIds?.length) {
    params.set('subscription_ids', subscriptionIds.join(','))
  }

  if (options.includeServices) {
    params.set('include_services', 'true')
  }

  return params.toString()
}

export async function fetchSubscriptions() {
  const response = await fetch(`${API_BASE}/subscriptions`)
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Failed to fetch subscriptions (${response.status}): ${text}`)
  }
  return response.json()
}

export async function fetchVmHealth(subscriptionIds, options = {}) {
  const query = buildHealthQuery(subscriptionIds, options)
  const response = await fetch(`${API_BASE}/health?${query}`)
  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Failed to fetch VM health (${response.status}): ${text}`)
  }
  return response.json()
}

export async function fetchVmServices(subscriptionId, resourceGroup, vmName) {
  const response = await fetch(
    `${API_BASE}/health/${encodeURIComponent(subscriptionId)}/${encodeURIComponent(resourceGroup)}/${encodeURIComponent(vmName)}/services`
  )

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Failed to fetch VM services (${response.status}): ${text}`)
  }

  return response.json()
}

export async function fetchVmAnalysis(subscriptionId, resourceGroup, vmName) {
  const response = await fetch(
    `${API_BASE}/health/${encodeURIComponent(subscriptionId)}/${encodeURIComponent(resourceGroup)}/${encodeURIComponent(vmName)}/analysis`
  )

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Failed to fetch VM analysis (${response.status}): ${text}`)
  }

  return response.json()
}

/**
 * RBAC hook for future backend app-role integration.
 * Expected backend shape:
 * { username: string, roles: string[] }
 *
 * If /me doesn't exist yet, we fall back to Viewer.
 */
export async function fetchMe() {
  try {
    const response = await fetch(`${API_BASE}/me`)
    if (!response.ok) {
      return {
        username: 'local-user',
        roles: ['Viewer']
      }
    }
    return response.json()
  } catch {
    return {
      username: 'local-user',
      roles: ['Viewer']
    }
  }
}