const API_BASE = 'http://localhost:8000/api/v1'

export async function fetchVmHealth() {
  const response = await fetch(`${API_BASE}/health`)
  if (!response.ok) throw new Error('Failed to fetch VM health')
  return response.json()
}

export async function fetchVmHealthDetail(vmName) {
  const response = await fetch(`${API_BASE}/health/${vmName}`)
  if (!response.ok) throw new Error('Failed to fetch VM detail')
  return response.json()
}

export async function triggerVmCheck(vmName) {
  const response = await fetch(`${API_BASE}/health/${vmName}/check`, {
    method: 'POST',
  })
  if (!response.ok) throw new Error('Failed to trigger VM check')
  return response.json()
}
