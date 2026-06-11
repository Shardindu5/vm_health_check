
export default function VmDetailPanel({ item }) {
  if (!item) {
    return (
      <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, background: '#fff' }}>
        Select a VM to view service details.
      </div>
    )
  }

  return (
    <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16, background: '#fff' }}>
      <h3 style={{ marginTop: 0 }}>{item.vm_name}</h3>
      <p><strong>Power State:</strong> {item.power_state}</p>
      <p><strong>Overall:</strong> {item.overall_status}</p>
      <p><strong>Source:</strong> {item.source}</p>
      <p><strong>Provisioning:</strong> {item.provisioning_state || 'n/a'}</p>

      <h4>Services</h4>
      {item.services?.length ? (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f5f5f5', textAlign: 'left' }}>
              <th style={{ padding: 10 }}>Name</th>
              <th style={{ padding: 10 }}>Display</th>
              <th style={{ padding: 10 }}>Critical</th>
              <th style={{ padding: 10 }}>Status</th>
              <th style={{ padding: 10 }}>Start Type</th>
            </tr>
          </thead>
          <tbody>
            {item.services.map((svc) => (
              <tr key={svc.service_name} style={{ borderTop: '1px solid #eee' }}>
                <td style={{ padding: 10 }}>{svc.service_name}</td>
                <td style={{ padding: 10 }}>{svc.display_name || '-'}</td>
                <td style={{ padding: 10 }}>{svc.critical ? 'Yes' : 'No'}</td>
                <td style={{ padding: 10 }}>{svc.status}</td>
                <td style={{ padding: 10 }}>{svc.start_type || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div>No service data. VM may be stopped or guest check unavailable.</div>
      )}
    </div>
  )
}
