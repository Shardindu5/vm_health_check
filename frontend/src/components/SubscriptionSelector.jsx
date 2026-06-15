export default function SubscriptionSelector({ subscriptions, selectedIds, onChange }) {
  const handleChange = (e) => {
    const values = Array.from(e.target.selectedOptions).map((opt) => opt.value)
    onChange(values)
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: 'block', fontWeight: 'bold', marginBottom: 8 }}>
        Select Azure Subscriptions
      </label>

      <select
        multiple
        value={selectedIds}
        onChange={handleChange}
        style={{ width: '100%', minHeight: 140, padding: 8 }}
      >
        {subscriptions.map((sub) => (
          <option key={sub.subscription_id} value={sub.subscription_id}>
            {sub.display_name} ({sub.subscription_id})
          </option>
        ))}
      </select>
    </div>
  )
}