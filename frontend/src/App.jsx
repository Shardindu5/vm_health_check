import { useEffect, useMemo, useState } from 'react'
import {
  fetchMe,
  fetchSubscriptions,
  fetchVmAnalysis,
  fetchVmHealth,
  fetchVmServices
} from './api'

export default function App() {
  const [me, setMe] = useState({ username: 'local-user', roles: ['Viewer'] })
  const [subscriptions, setSubscriptions] = useState([])
  const [selectedSubscriptionIds, setSelectedSubscriptionIds] = useState([])
  const [items, setItems] = useState([])

  const [selectedVm, setSelectedVm] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [services, setServices] = useState([])

  const [loading, setLoading] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [serviceLoading, setServiceLoading] = useState(false)
  const [error, setError] = useState('')

  // Filters / Search
  const [search, setSearch] = useState('')
  const [osFilter, setOsFilter] = useState('all')
  const [powerFilter, setPowerFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [rgFilter, setRgFilter] = useState('all')

  useEffect(() => {
    bootstrap()
  }, [])

  useEffect(() => {
    if (selectedSubscriptionIds.length > 0) {
      refreshHealth()
    }
  }, [selectedSubscriptionIds])

  async function bootstrap() {
    setError('')

    try {
      const [meData, subs] = await Promise.all([
        fetchMe(),
        fetchSubscriptions()
      ])

      setMe(meData || { username: 'local-user', roles: ['Viewer'] })
      setSubscriptions(subs || [])

      if ((subs || []).length > 0) {
        setSelectedSubscriptionIds([subs[0].subscription_id])
      }
    } catch (err) {
      setError(err.message)
    }
  }

  async function refreshHealth() {
    if (!selectedSubscriptionIds.length) return

    setLoading(true)
    setError('')
    setSelectedVm(null)
    setAnalysis(null)
    setServices([])

    try {
      const data = await fetchVmHealth(selectedSubscriptionIds)
      setItems(data || [])
    } catch (err) {
      setItems([])
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleAnalyze(vm) {
    setSelectedVm(vm)
    setAnalysis(null)
    setServices([])
    setDetailLoading(true)
    setError('')

    try {
      const result = await fetchVmAnalysis(
        vm.subscription_id,
        vm.resource_group,
        vm.vm_name
      )
      setAnalysis(result)
      setServices(result?.services || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setDetailLoading(false)
    }
  }

  async function handleCheckServices(vm) {
    setSelectedVm(vm)
    setServiceLoading(true)
    setServices([])
    setError('')

    try {
      const data = await fetchVmServices(
        vm.subscription_id,
        vm.resource_group,
        vm.vm_name
      )
      setServices(data || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setServiceLoading(false)
    }
  }

  function handleSubscriptionChange(e) {
    const values = Array.from(e.target.selectedOptions).map((opt) => opt.value)
    setSelectedSubscriptionIds(values)
  }

  const canView = hasRole(me.roles, ['Viewer', 'Operator', 'Admin'])
  const canOperate = hasRole(me.roles, ['Operator', 'Admin'])
  const canAdmin = hasRole(me.roles, ['Admin'])

  const resourceGroups = useMemo(() => {
    const values = Array.from(new Set(items.map((x) => x.resource_group).filter(Boolean)))
    return values.sort((a, b) => a.localeCompare(b))
  }, [items])

  const filteredItems = useMemo(() => {
    return items.filter((vm) => {
      const text = search.trim().toLowerCase()

      const matchesText =
        !text ||
        String(vm.vm_name || '').toLowerCase().includes(text) ||
        String(vm.resource_group || '').toLowerCase().includes(text) ||
        String(vm.os_type || '').toLowerCase().includes(text) ||
        String(vm.root_cause || '').toLowerCase().includes(text)

      const matchesOs =
        osFilter === 'all' ||
        String(vm.os_type || '').toLowerCase() === osFilter.toLowerCase()

      const matchesPower =
        powerFilter === 'all' ||
        String(vm.power_state || '').toLowerCase() === powerFilter.toLowerCase()

      const matchesStatus =
        statusFilter === 'all' ||
        String(vm.overall_status || '').toLowerCase() === statusFilter.toLowerCase()

      const matchesRg =
        rgFilter === 'all' ||
        String(vm.resource_group || '').toLowerCase() === rgFilter.toLowerCase()

      return matchesText && matchesOs && matchesPower && matchesStatus && matchesRg
    })
  }, [items, search, osFilter, powerFilter, statusFilter, rgFilter])

  const summary = useMemo(() => {
    const result = {
      total: items.length,
      running: 0,
      stopped: 0,
      healthy: 0,
      warning: 0,
      critical: 0,
      unknown: 0
    }

    for (const vm of items) {
      const power = String(vm.power_state || '').toLowerCase()
      const status = String(vm.overall_status || '').toLowerCase()

      if (power === 'running') result.running += 1
      else if (power === 'stopped' || power === 'deallocated') result.stopped += 1

      if (status === 'healthy') result.healthy += 1
      else if (status === 'warning') result.warning += 1
      else if (status === 'critical') result.critical += 1
      else result.unknown += 1
    }

    return result
  }, [items])

  return (
    <div style={styles.page}>
      <div style={styles.wrapper}>
        <header style={styles.header}>
          <div>
            <h1 style={styles.pageTitle}>Azure VM Health Dashboard</h1>
            <p style={styles.pageSubtitle}>
              Resource Graph-backed VM inventory, layered health, root-cause view, and role-aware UI.
            </p>
          </div>

          <div style={styles.headerRight}>
            <div style={styles.userChip}>
              <span style={styles.userChipLabel}>User</span>
              <span style={styles.userChipValue}>{me.username}</span>
            </div>

            <div style={styles.roleChip}>
              <span style={styles.userChipLabel}>Role(s)</span>
              <span style={styles.userChipValue}>{(me.roles || []).join(', ')}</span>
            </div>

            <button
              style={styles.primaryButton}
              onClick={refreshHealth}
              disabled={!selectedSubscriptionIds.length || loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </header>

        {error && <div style={styles.errorBox}>{error}</div>}

        {!canView ? (
          <div style={styles.emptyState}>
            You do not currently have UI permission to view VM health.
          </div>
        ) : (
          <>
            {/* Filters / Subscription section */}
            <section style={styles.card}>
              <div style={styles.cardHeader}>
                <h2 style={styles.cardTitle}>Filters & Search</h2>
                <span style={styles.cardHint}>
                  Search and refine the fleet view
                </span>
              </div>

              <div style={styles.filterGrid}>
                <div style={styles.fieldBlock}>
                  <label style={styles.label}>Subscriptions</label>
                  <select
                    multiple
                    value={selectedSubscriptionIds}
                    onChange={handleSubscriptionChange}
                    style={styles.multiSelect}
                  >
                    {subscriptions.map((sub) => (
                      <option key={sub.subscription_id} value={sub.subscription_id}>
                        {sub.display_name} ({sub.subscription_id})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.fieldBlock}>
                  <label style={styles.label}>Search</label>
                  <input
                    style={styles.input}
                    placeholder="Search VM, resource group, OS, root cause..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />

                  <label style={styles.label}>OS</label>
                  <select
                    style={styles.select}
                    value={osFilter}
                    onChange={(e) => setOsFilter(e.target.value)}
                  >
                    <option value="all">All</option>
                    <option value="windows">Windows</option>
                    <option value="linux">Linux</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>

                <div style={styles.fieldBlock}>
                  <label style={styles.label}>Power State</label>
                  <select
                    style={styles.select}
                    value={powerFilter}
                    onChange={(e) => setPowerFilter(e.target.value)}
                  >
                    <option value="all">All</option>
                    <option value="running">Running</option>
                    <option value="stopped">Stopped</option>
                    <option value="deallocated">Deallocated</option>
                    <option value="unknown">Unknown</option>
                  </select>

                  <label style={styles.label}>Overall Status</label>
                  <select
                    style={styles.select}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All</option>
                    <option value="healthy">HEALTHY</option>
                    <option value="warning">WARNING</option>
                    <option value="critical">CRITICAL</option>
                    <option value="unknown">UNKNOWN</option>
                  </select>
                </div>

                <div style={styles.fieldBlock}>
                  <label style={styles.label}>Resource Group</label>
                  <select
                    style={styles.select}
                    value={rgFilter}
                    onChange={(e) => setRgFilter(e.target.value)}
                  >
                    <option value="all">All</option>
                    {resourceGroups.map((rg) => (
                      <option key={rg} value={rg}>
                        {rg}
                      </option>
                    ))}
                  </select>

                  <label style={styles.label}>Actions</label>
                  <div style={styles.inlineActions}>
                    <button
                      style={styles.secondaryButton}
                      onClick={() => {
                        setSearch('')
                        setOsFilter('all')
                        setPowerFilter('all')
                        setStatusFilter('all')
                        setRgFilter('all')
                      }}
                    >
                      Clear Filters
                    </button>

                    {canAdmin && (
                      <button style={styles.ghostButton} disabled>
                        Admin Hook
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Summary */}
            <section style={styles.summaryGrid}>
              <SummaryCard label="Total VMs" value={summary.total} tone="default" />
              <SummaryCard label="Running" value={summary.running} tone="green" />
              <SummaryCard label="Stopped" value={summary.stopped} tone="red" />
              <SummaryCard label="Healthy" value={summary.healthy} tone="green" />
              <SummaryCard label="Warning" value={summary.warning} tone="orange" />
              <SummaryCard label="Critical" value={summary.critical} tone="red" />
            </section>

            {/* Main layout */}
            <section style={styles.mainGrid}>
              {/* Fleet table */}
              <div style={styles.card}>
                <div style={styles.cardHeader}>
                  <h2 style={styles.cardTitle}>Virtual Machines</h2>
                  <span style={styles.cardHint}>
                    {loading
                      ? 'Loading...'
                      : `${filteredItems.length} shown / ${items.length} total`}
                  </span>
                </div>

                {loading ? (
                  <div style={styles.emptyState}>Loading VM fleet...</div>
                ) : filteredItems.length === 0 ? (
                  <div style={styles.emptyState}>
                    No VMs matched the current filters.
                  </div>
                ) : (
                  <div style={styles.tableWrapper}>
                    <table style={styles.table}>
                      <thead>
                        <tr>
                          <th style={styles.th}>VM Name</th>
                          <th style={styles.th}>Resource Group</th>
                          <th style={styles.th}>OS</th>
                          <th style={styles.th}>Location</th>
                          <th style={styles.th}>Power</th>
                          <th style={styles.th}>Overall</th>
                          <th style={styles.th}>Root Cause</th>
                          <th style={styles.thCenter}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredItems.map((vm) => (
                          <tr
                            key={`${vm.subscription_id}-${vm.resource_group}-${vm.vm_name}`}
                            style={{
                              background:
                                selectedVm?.vm_name === vm.vm_name &&
                                selectedVm?.resource_group === vm.resource_group
                                  ? '#f8fbff'
                                  : '#fff'
                            }}
                          >
                            <td style={styles.tdStrong}>{vm.vm_name}</td>
                            <td style={styles.td}>{vm.resource_group}</td>
                            <td style={styles.tdCaps}>{vm.os_type || 'unknown'}</td>
                            <td style={styles.td}>{vm.location || 'n/a'}</td>
                            <td style={styles.td}>
                              <Badge value={vm.power_state} />
                            </td>
                            <td style={styles.td}>
                              <Badge value={vm.overall_status} />
                            </td>
                            <td style={styles.tdMuted}>
                              {truncate(vm.root_cause || 'No analysis yet', 90)}
                            </td>
                            <td style={styles.tdCenter}>
                              <div style={styles.actionStack}>
                                <button
                                  style={styles.secondaryButton}
                                  onClick={() => handleAnalyze(vm)}
                                >
                                  Analyze
                                </button>

                                <button
                                  style={{
                                    ...styles.ghostButton,
                                    opacity: canOperate ? 1 : 0.45,
                                    cursor: canOperate ? 'pointer' : 'not-allowed'
                                  }}
                                  onClick={() => canOperate && handleCheckServices(vm)}
                                  disabled={!canOperate}
                                  title={
                                    canOperate
                                      ? 'Run on-demand guest service check'
                                      : 'Operator/Admin role required'
                                  }
                                >
                                  Check Services
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Detail panel */}
              <div style={styles.card}>
                <div style={styles.cardHeader}>
                  <h2 style={styles.cardTitle}>VM Details</h2>
                  <span style={styles.cardHint}>
                    {selectedVm ? selectedVm.vm_name : 'No VM selected'}
                  </span>
                </div>

                {!selectedVm ? (
                  <div style={styles.emptyState}>
                    Select a VM and click <strong>Analyze</strong> to view layered health and root cause.
                  </div>
                ) : detailLoading ? (
                  <div style={styles.emptyState}>Loading VM analysis...</div>
                ) : (
                  <>
                    <div style={styles.metaCard}>
                      <div><strong>VM:</strong> {selectedVm.vm_name}</div>
                      <div><strong>RG:</strong> {selectedVm.resource_group}</div>
                      <div><strong>Subscription:</strong> {selectedVm.subscription_id}</div>
                      <div><strong>OS:</strong> {selectedVm.os_type}</div>
                      <div><strong>Location:</strong> {selectedVm.location || 'n/a'}</div>
                    </div>

                    <div style={styles.sectionBlock}>
                      <h3 style={styles.sectionTitle}>Root Cause</h3>
                      <div style={styles.rootCauseBox}>
                        {analysis?.root_cause || selectedVm.root_cause || 'No analysis available yet.'}
                      </div>
                    </div>

                    <div style={styles.sectionBlock}>
                      <h3 style={styles.sectionTitle}>Layered Health</h3>

                      {analysis?.layers?.length ? (
                        <div style={styles.layerList}>
                          {analysis.layers.map((layer) => (
                            <div key={layer.layer} style={styles.layerCard}>
                              <div style={styles.layerTop}>
                                <div style={styles.layerTitle}>{layer.layer}</div>
                                <Badge value={layer.status} />
                              </div>

                              <div style={styles.layerSummary}>{layer.summary}</div>

                              {!!layer.signals?.length && (
                                <ul style={styles.signalList}>
                                  {layer.signals.map((signal, idx) => (
                                    <li key={`${layer.layer}-${idx}`} style={styles.signalItem}>
                                      {signal}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={styles.emptyState}>No layered analysis returned yet.</div>
                      )}
                    </div>

                    <div style={styles.sectionBlock}>
                      <div style={styles.inlineTitleRow}>
                        <h3 style={styles.sectionTitle}>Service Health</h3>

                        <button
                          style={{
                            ...styles.secondaryButton,
                            opacity: canOperate ? 1 : 0.45,
                            cursor: canOperate ? 'pointer' : 'not-allowed'
                          }}
                          onClick={() => canOperate && handleCheckServices(selectedVm)}
                          disabled={!canOperate}
                          title={
                            canOperate
                              ? 'Refresh service health'
                              : 'Operator/Admin role required'
                          }
                        >
                          {serviceLoading ? 'Checking...' : 'Refresh Services'}
                        </button>
                      </div>

                      {serviceLoading ? (
                        <div style={styles.emptyState}>Running guest service check...</div>
                      ) : services?.length ? (
                        <div style={styles.serviceList}>
                          {services.map((svc) => (
                            <div key={svc.service_name} style={styles.serviceCard}>
                              <div style={styles.serviceTop}>
                                <div>
                                  <div style={styles.serviceName}>
                                    {svc.display_name || svc.service_name}
                                  </div>
                                  <div style={styles.serviceSubName}>{svc.service_name}</div>
                                </div>

                                <Badge value={svc.status} />
                              </div>

                              <div style={styles.serviceMeta}>
                                <span>
                                  <strong>Critical:</strong> {svc.critical ? 'Yes' : 'No'}
                                </span>
                                <span>
                                  <strong>Start Type:</strong> {svc.start_type || 'N/A'}
                                </span>
                              </div>

                              {svc.details && (
                                <div style={styles.serviceDetails}>{svc.details}</div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={styles.emptyState}>
                          No service data loaded yet. Use <strong>Analyze</strong> or <strong>Refresh Services</strong>.
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}

function SummaryCard({ label, value, tone }) {
  const color =
    tone === 'green'
      ? '#198754'
      : tone === 'red'
      ? '#dc3545'
      : tone === 'orange'
      ? '#fd7e14'
      : '#111827'

  return (
    <div style={styles.summaryCard}>
      <div style={styles.summaryLabel}>{label}</div>
      <div style={{ ...styles.summaryValue, color }}>{value}</div>
    </div>
  )
}

function Badge({ value }) {
  const normalized = String(value || '').toLowerCase()

  let background = '#6c757d'

  if (normalized.includes('running') || normalized.includes('healthy')) {
    background = '#198754'
  } else if (
    normalized.includes('critical') ||
    normalized.includes('stopped') ||
    normalized.includes('deallocated')
  ) {
    background = '#dc3545'
  } else if (normalized.includes('warning')) {
    background = '#fd7e14'
  }

  return (
    <span style={{ ...styles.badge, background }}>
      {String(value || 'Unknown')}
    </span>
  )
}

function hasRole(userRoles = [], allowed = []) {
  return userRoles.some((role) => allowed.includes(role))
}

function truncate(text, max) {
  const value = String(text || '')
  if (value.length <= max) return value
  return `${value.slice(0, max)}...`
}

const styles = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(180deg, #f5f7fb 0%, #eef2f7 100%)',
    padding: '24px'
  },
  wrapper: {
    maxWidth: '1500px',
    margin: '0 auto'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '20px',
    marginBottom: '24px',
    flexWrap: 'wrap'
  },
  headerRight: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
    flexWrap: 'wrap'
  },
  pageTitle: {
    margin: 0,
    fontSize: '32px',
    fontWeight: 700,
    color: '#111827'
  },
  pageSubtitle: {
    margin: '8px 0 0 0',
    color: '#6b7280',
    fontSize: '14px'
  },
  card: {
    background: '#ffffff',
    borderRadius: '18px',
    padding: '20px',
    boxShadow: '0 10px 30px rgba(15, 23, 42, 0.08)',
    border: '1px solid #e5e7eb',
    marginBottom: '20px'
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
    flexWrap: 'wrap'
  },
  cardTitle: {
    margin: 0,
    fontSize: '20px',
    color: '#111827'
  },
  cardHint: {
    color: '#6b7280',
    fontSize: '13px'
  },
  errorBox: {
    background: '#fef2f2',
    color: '#991b1b',
    border: '1px solid #fecaca',
    padding: '12px 14px',
    borderRadius: '12px',
    marginBottom: '18px'
  },
  filterGrid: {
    display: 'grid',
    gridTemplateColumns: '1.3fr 1fr 1fr 1fr',
    gap: '18px'
  },
  fieldBlock: {
    display: 'grid',
    gap: '10px',
    alignContent: 'start'
  },
  label: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#374151'
  },
  input: {
    width: '100%',
    height: '42px',
    borderRadius: '10px',
    border: '1px solid #d1d5db',
    padding: '0 12px',
    fontSize: '14px',
    outline: 'none',
    background: '#fff'
  },
  select: {
    width: '100%',
    height: '42px',
    borderRadius: '10px',
    border: '1px solid #d1d5db',
    padding: '0 12px',
    fontSize: '14px',
    outline: 'none',
    background: '#fff'
  },
  multiSelect: {
    width: '100%',
    minHeight: '140px',
    borderRadius: '12px',
    border: '1px solid #d1d5db',
    padding: '12px',
    fontSize: '14px',
    outline: 'none',
    background: '#fff'
  },
  inlineActions: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap'
  },
  summaryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '16px',
    marginBottom: '20px'
  },
  summaryCard: {
    background: '#ffffff',
    borderRadius: '16px',
    padding: '18px',
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
    border: '1px solid #e5e7eb'
  },
  summaryLabel: {
    fontSize: '13px',
    color: '#6b7280',
    marginBottom: '8px'
  },
  summaryValue: {
    fontSize: '28px',
    fontWeight: 700
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: '1.8fr 1fr',
    gap: '20px',
    alignItems: 'start'
  },
  tableWrapper: {
    overflowX: 'auto'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse'
  },
  th: {
    textAlign: 'left',
    padding: '14px 12px',
    background: '#f8fafc',
    color: '#374151',
    borderBottom: '1px solid #e5e7eb',
    fontSize: '13px',
    fontWeight: 600,
    position: 'sticky',
    top: 0
  },
  thCenter: {
    textAlign: 'center',
    padding: '14px 12px',
    background: '#f8fafc',
    color: '#374151',
    borderBottom: '1px solid #e5e7eb',
    fontSize: '13px',
    fontWeight: 600,
    position: 'sticky',
    top: 0
  },
  td: {
    padding: '14px 12px',
    borderBottom: '1px solid #f1f5f9',
    color: '#374151',
    fontSize: '14px',
    verticalAlign: 'middle'
  },
  tdStrong: {
    padding: '14px 12px',
    borderBottom: '1px solid #f1f5f9',
    color: '#111827',
    fontWeight: 600,
    fontSize: '14px',
    verticalAlign: 'middle'
  },
  tdCaps: {
    padding: '14px 12px',
    borderBottom: '1px solid #f1f5f9',
    color: '#374151',
    fontSize: '14px',
    textTransform: 'capitalize',
    verticalAlign: 'middle'
  },
  tdMuted: {
    padding: '14px 12px',
    borderBottom: '1px solid #f1f5f9',
    color: '#6b7280',
    fontSize: '13px',
    verticalAlign: 'middle'
  },
  tdCenter: {
    padding: '14px 12px',
    borderBottom: '1px solid #f1f5f9',
    textAlign: 'center',
    verticalAlign: 'middle'
  },
  actionStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    alignItems: 'center'
  },
  badge: {
    display: 'inline-block',
    color: '#fff',
    padding: '6px 12px',
    borderRadius: '999px',
    fontSize: '12px',
    fontWeight: 600,
    minWidth: '84px',
    textAlign: 'center'
  },
  primaryButton: {
    border: 'none',
    background: '#2563eb',
    color: '#fff',
    padding: '10px 18px',
    borderRadius: '10px',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    boxShadow: '0 6px 16px rgba(37, 99, 235, 0.28)'
  },
  secondaryButton: {
    border: 'none',
    background: '#0f172a',
    color: '#fff',
    padding: '8px 14px',
    borderRadius: '10px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  ghostButton: {
    border: '1px solid #d1d5db',
    background: '#ffffff',
    color: '#374151',
    padding: '8px 14px',
    borderRadius: '10px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer'
  },
  emptyState: {
    padding: '24px',
    textAlign: 'center',
    color: '#6b7280',
    background: '#f9fafb',
    borderRadius: '12px',
    border: '1px dashed #d1d5db'
  },
  userChip: {
    background: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '12px',
    padding: '10px 12px',
    display: 'grid',
    gap: '3px'
  },
  roleChip: {
    background: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '12px',
    padding: '10px 12px',
    display: 'grid',
    gap: '3px'
  },
  userChipLabel: {
    color: '#6b7280',
    fontSize: '11px',
    fontWeight: 600
  },
  userChipValue: {
    color: '#111827',
    fontSize: '13px',
    fontWeight: 600
  },
  metaCard: {
    display: 'grid',
    gap: '8px',
    padding: '14px',
    borderRadius: '12px',
    background: '#f8fafc',
    border: '1px solid #e5e7eb',
    fontSize: '14px',
    color: '#374151',
    marginBottom: '16px'
  },
  sectionBlock: {
    marginBottom: '18px'
  },
  sectionTitle: {
    margin: '0 0 12px 0',
    fontSize: '16px',
    color: '#111827'
  },
  inlineTitleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '12px',
    flexWrap: 'wrap'
  },
  rootCauseBox: {
    padding: '14px',
    borderRadius: '12px',
    background: '#fff7ed',
    border: '1px solid #fed7aa',
    color: '#9a3412',
    fontSize: '14px',
    lineHeight: 1.5
  },
  layerList: {
    display: 'grid',
    gap: '12px'
  },
  layerCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '14px',
    padding: '14px',
    background: '#ffffff'
  },
  layerTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '10px'
  },
  layerTitle: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#111827',
    textTransform: 'capitalize'
  },
  layerSummary: {
    fontSize: '14px',
    color: '#374151',
    marginBottom: '10px'
  },
  signalList: {
    margin: 0,
    paddingLeft: '18px'
  },
  signalItem: {
    fontSize: '13px',
    color: '#6b7280',
    marginBottom: '6px'
  },
  serviceList: {
    display: 'grid',
    gap: '12px'
  },
  serviceCard: {
    border: '1px solid #e5e7eb',
    borderRadius: '14px',
    padding: '14px',
    background: '#ffffff'
  },
  serviceTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '10px'
  },
  serviceName: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#111827'
  },
  serviceSubName: {
    fontSize: '12px',
    color: '#6b7280',
    marginTop: '4px'
  },
  serviceMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '10px',
    flexWrap: 'wrap',
    fontSize: '13px',
    color: '#374151',
    marginBottom: '8px'
  },
  serviceDetails: {
    fontSize: '12px',
    color: '#6b7280',
    background: '#f9fafb',
    borderRadius: '10px',
    padding: '8px 10px'
  }
}