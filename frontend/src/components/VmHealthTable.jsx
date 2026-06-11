
function badgeColor(status) {
  switch (status) {
    case 'HEALTHY':
      return '#0a7f3f'
    case 'WARNING':
      return '#b26a00'
    case 'CRITICAL':
      return '#b00020'
    default:
      return '#666'
  }
}

export default function VmHealthTable({ items, onSelect, onRefreshOne }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff' }}>
      <thead>
        <tr style={{ background: '#f5f5f5', textAlign: 'left' }}>
          <th style={{ padding: 12 }}>VM</th>
          <th style={{ padding: 12 }}>RG</th>
          <th style={{ padding: 12 }}>OS</th>
          <th style={{ padding: 12 }}>Env</th>
          <th style={{ padding: 12 }}>Power</th>
          <th style={{ padding: 12 }}>Overall</th>
          <th style={{ padding: 12 }}>Checked At</th>
          <th style={{ padding: 12 }}>Action</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.vm_name} style={{ borderTop: '1px solid #eee' }}>
            <td style={{ padding: 12 }}>
              <button onClick={() => onSelect(item.vm_name)} style={{ border: 'none', background: 'none', color: '#0a58ca', cursor: 'pointer' }}>
                {item.vm_name}
              </button>
            </td>
            <td style={{ padding: 12 }}>{item.resource_group}</td>
            <td style={{ padding: 12 }}>{item.os_type}</td>
            <td style={{ padding: 12 }}>{item.environment}</td>
            <td style={{ padding: 12 }}>{item.power_state}</td>
            <td style={{ padding: 12 }}>
              <span style={{ color: '#fff', background: badgeColor(item.overall_status), borderRadius: 999, padding: '4px 10px', fontSize: 12 }}>
                {item.overall_status}
              </span>
            </td>
            <td style={{ padding: 12 }}>{new Date(item.checked_at).toLocaleString()}</td>
            <td style={{ padding: 12 }}>
              <button onClick={() => onRefreshOne(item.vm_name)}>Check now</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
