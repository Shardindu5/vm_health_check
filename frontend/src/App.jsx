
import { useEffect, useState } from 'react'
import { fetchVmHealth, fetchVmHealthDetail, triggerVmCheck } from './api'
import SummaryCards from './components/SummaryCards'
import VmHealthTable from './components/VmHealthTable'
import VmDetailPanel from './components/VmDetailPanel'

export default function App() {
  const [items, setItems] = useState([])
  const [selectedVm, setSelectedVm] = useState(null)
  const [selectedDetail, setSelectedDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadAll = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchVmHealth()
      setItems(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const loadDetail = async (vmName) => {
    setSelectedVm(vmName)
    setError('')
    try {
      const detail = await fetchVmHealthDetail(vmName)
      setSelectedDetail(detail)
    } catch (err) {
      setError(err.message)
    }
  }

  const runCheck = async (vmName) => {
    setError('')
    try {
      const detail = await triggerVmCheck(vmName)
      setSelectedDetail(detail)
      await loadAll()
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  return (
    <div style={{ fontFamily: 'Arial, sans-serif', background: '#f7f7f9', minHeight: '100vh', padding: 24 }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <h1 style={{ marginTop: 0 }}>VM Health Check Dashboard</h1>
        <p style={{ color: '#555' }}>MVP dashboard for Azure VM power state and in-guest service status.</p>

        {error && (
          <div style={{ background: '#fdecea', color: '#842029', padding: 12, borderRadius: 8, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <button onClick={loadAll}>Refresh All</button>
        </div>

        {loading ? (
          <div>Loading...</div>
        ) : (
          <>
            <SummaryCards items={items} />

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, alignItems: 'start' }}>
              <div style={{ overflowX: 'auto' }}>
                <VmHealthTable items={items} onSelect={loadDetail} onRefreshOne={runCheck} />
              </div>
              <VmDetailPanel item={selectedDetail} selectedVm={selectedVm} />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
