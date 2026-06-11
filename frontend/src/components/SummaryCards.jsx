export default function SummaryCards({ items }) {
  const summary = items.reduce(
    (acc, item) => {
      acc.total += 1
      const key = item.overall_status
      acc[key] = (acc[key] || 0) + 1
      return acc
    },
    { total: 0, HEALTHY: 0, WARNING: 0, CRITICAL: 0, UNKNOWN: 0 }
  )

  const cards = [
    ['Total VMs', summary.total],
    ['Healthy', summary.HEALTHY],
    ['Warning', summary.WARNING],
    ['Critical', summary.CRITICAL],
    ['Unknown', summary.UNKNOWN],
  ]

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 12,
        marginBottom: 16,
      }}
    >
      {cards.map(([label, value]) => (
        <div
          key={label}
          style={{
            border: '1px solid #ddd',
            borderRadius: 8,
            padding: 16,
            background: '#fff',
          }}
        >
          <div style={{ fontSize: 12, color: '#666' }}>{label}</div>
          <div style={{ fontSize: 24, fontWeight: 'bold', marginTop: 4 }}>
            {value}
          </div>
        </div>
      ))}
    </div>
  )
}