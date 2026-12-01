import { useCallback, useEffect, useMemo, useState } from 'react'
import { FEATURED_DRINKS, MENU_DRINKS, formatPeso } from '../data/menu'
import AdminLoyalty from '../components/AdminLoyalty'
import { EMPTY_ORDER_FILTER, drinkNames, filterOrders, isFiltering, ordersTotal } from '../data/orderFilter'

const ADMIN_KEY_STORAGE = 'mori-matcha-admin-key'
const STATUSES = ['pending', 'paid', 'shipped']
const PAYMENT_METHODS = ['GCash', 'BDO', 'Maya', 'Cash']
const AVAILABILITY_STATUSES = [
  { value: 'available', label: 'Available' },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'coming_soon', label: 'Coming Soon' },
]
const ALL_DRINKS = [...FEATURED_DRINKS, ...MENU_DRINKS]

function formatTimestamp(iso) {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso))
}

function formatItems(items) {
  return items
    .map((item) => {
      let detail = (item.size ? item.size + ', ' : '') + item.level + ' sugar'
      if (item.milk && item.milk !== 'Regular Milk') detail += ', ' + item.milk
      return item.qty + 'x ' + item.name + ' (' + detail + ')'
    })
    .join('; ')
}

function csvCell(value) {
  const s = String(value ?? '')
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

function downloadOrdersCsv(orders) {
  const header = ['Timestamp', 'Order Number', 'Items', 'Total', 'Status', 'Payment Method']
  const rows = orders.map((o) => [
    formatTimestamp(o.created_at),
    o.order_number,
    formatItems(o.items),
    Number(o.total),
    o.status,
    o.payment_method || '',
  ])
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'mori-matcha-orders-' + new Date().toISOString().slice(0, 10) + '.csv'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function AdminPage() {
  const [adminKey, setAdminKey] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_KEY_STORAGE) || ''
    } catch (e) {
      return ''
    }
  })
  const [keyInput, setKeyInput] = useState('')
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [availabilityStatuses, setAvailabilityStatuses] = useState({})
  const [view, setView] = useState('orders')
  const [trashOrders, setTrashOrders] = useState(null)
  const [trashLoading, setTrashLoading] = useState(false)
  const [filter, setFilter] = useState(EMPTY_ORDER_FILTER)
  const shownOrders = useMemo(() => filterOrders(orders || [], filter), [orders, filter])
  const drinkOptions = useMemo(() => drinkNames(ALL_DRINKS.map((d) => d.name), orders), [orders])
  const filtering = isFiltering(filter)
  const setFilterField = (field) => (e) => setFilter((f) => ({ ...f, [field]: e.target.value }))

  const loadOrders = useCallback(async (key) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/orders', { headers: { 'X-Admin-Key': key } })
      if (res.status === 401) {
        setError('Wrong admin key.')
        setOrders(null)
        try {
          localStorage.removeItem(ADMIN_KEY_STORAGE)
        } catch (e) {}
        setAdminKey('')
        return
      }
      if (!res.ok) {
        setError('Failed to load orders.')
        return
      }
      const data = await res.json()
      setOrders(data.orders)
    } catch (e) {
      setError('Failed to load orders.')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadTrash = useCallback(async () => {
    setTrashLoading(true)
    try {
      const res = await fetch('/api/orders?trash=1', { headers: { 'X-Admin-Key': adminKey } })
      if (res.ok) {
        const data = await res.json()
        setTrashOrders(data.orders)
      }
    } catch (e) {}
    setTrashLoading(false)
  }, [adminKey])

  function handleViewTrash() {
    setView('trash')
    loadTrash()
  }

  const loadAvailability = useCallback(async () => {
    try {
      const res = await fetch('/api/availability')
      if (!res.ok) return
      const data = await res.json()
      setAvailabilityStatuses(data.statuses || {})
    } catch (e) {}
  }, [])

  useEffect(() => {
    if (adminKey) {
      loadOrders(adminKey)
      loadAvailability()
    }
  }, [adminKey, loadOrders, loadAvailability])

  async function handleAvailabilityChange(drinkKey, status) {
    setAvailabilityStatuses((prev) => {
      const next = { ...prev }
      if (status === 'available') delete next[drinkKey]
      else next[drinkKey] = status
      return next
    })
    try {
      const res = await fetch('/api/availability', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
        body: JSON.stringify({ drinkKey, status }),
      })
      if (!res.ok) throw new Error('failed')
    } catch (e) {
      setError('Failed to update availability for ' + drinkKey + ' — refresh and try again.')
    }
  }

  function handleKeySubmit(e) {
    e.preventDefault()
    if (!keyInput) return
    try {
      localStorage.setItem(ADMIN_KEY_STORAGE, keyInput)
    } catch (e) {}
    setAdminKey(keyInput)
  }

  async function handleStatusChange(orderNumber, status) {
    setOrders((prev) => prev.map((o) => (o.order_number === orderNumber ? { ...o, status } : o)))
    try {
      const res = await fetch('/api/orders/' + encodeURIComponent(orderNumber), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) throw new Error('failed')
    } catch (e) {
      setError('Failed to update status for ' + orderNumber + ' — refresh and try again.')
    }
  }

  async function handlePaymentMethodChange(orderNumber, paymentMethod) {
    setOrders((prev) => prev.map((o) => (o.order_number === orderNumber ? { ...o, payment_method: paymentMethod } : o)))
    try {
      const res = await fetch('/api/orders/' + encodeURIComponent(orderNumber), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
        body: JSON.stringify({ paymentMethod: paymentMethod || null }),
      })
      if (!res.ok) throw new Error('failed')
    } catch (e) {
      setError('Failed to update payment method for ' + orderNumber + ' — refresh and try again.')
    }
  }

  async function handleDelete(orderNumber) {
    if (!window.confirm('Move order ' + orderNumber + ' to trash? You can restore it later from the Trash tab.')) return
    const previous = orders
    setOrders((prev) => prev.filter((o) => o.order_number !== orderNumber))
    try {
      const res = await fetch('/api/orders/' + encodeURIComponent(orderNumber), {
        method: 'DELETE',
        headers: { 'X-Admin-Key': adminKey },
      })
      if (!res.ok) throw new Error('failed')
    } catch (e) {
      setOrders(previous)
      setError('Failed to delete ' + orderNumber + ' — try again.')
    }
  }

  async function handleRestore(orderNumber) {
    const previous = trashOrders
    setTrashOrders((prev) => prev.filter((o) => o.order_number !== orderNumber))
    try {
      const res = await fetch('/api/orders/' + encodeURIComponent(orderNumber), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': adminKey },
        body: JSON.stringify({ restore: true }),
      })
      if (!res.ok) throw new Error('failed')
      loadOrders(adminKey)
    } catch (e) {
      setTrashOrders(previous)
      setError('Failed to restore ' + orderNumber + ' — try again.')
    }
  }

  async function handleDeleteForever(orderNumber) {
    if (!window.confirm('Permanently delete order ' + orderNumber + '? This cannot be undone.')) return
    const previous = trashOrders
    setTrashOrders((prev) => prev.filter((o) => o.order_number !== orderNumber))
    try {
      const res = await fetch('/api/orders/' + encodeURIComponent(orderNumber) + '?permanent=1', {
        method: 'DELETE',
        headers: { 'X-Admin-Key': adminKey },
      })
      if (!res.ok) throw new Error('failed')
    } catch (e) {
      setTrashOrders(previous)
      setError('Failed to permanently delete ' + orderNumber + ' — try again.')
    }
  }

  if (!adminKey) {
    return (
      <div className="admin-page">
        <form className="admin-key-form" onSubmit={handleKeySubmit}>
          <h1>Mori Matcha — Admin</h1>
          <label htmlFor="admin-key-input">Admin key</label>
          <input
            id="admin-key-input"
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            autoFocus
          />
          <button type="submit" className="btn btn-primary">
            Enter
          </button>
          {error && <p className="admin-error">{error}</p>}
        </form>
      </div>
    )
  }

  return (
    <div className="admin-page">
      <div className="admin-availability">
        <h2>Menu Availability</h2>
        <div className="admin-availability-list">
          {ALL_DRINKS.map((drink) => {
            const status = availabilityStatuses[drink.key] || 'available'
            return (
              <div key={drink.key} className="admin-availability-item">
                <span>{drink.name}</span>
                <select
                  className="admin-status-select"
                  aria-label={`Availability of ${drink.name}`}
                  value={status}
                  onChange={(e) => handleAvailabilityChange(drink.key, e.target.value)}
                >
                  {AVAILABILITY_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            )
          })}
        </div>
      </div>

      <div className="admin-header">
        <h1>Mori Matcha — {view === 'trash' ? 'Trash' : view === 'loyalty' ? 'Loyalty cards' : 'Orders'}</h1>
        <div className="admin-header-actions">
          {view === 'loyalty' ? (
            <button type="button" className="btn btn-ghost" onClick={() => setView('orders')}>
              Back to Orders
            </button>
          ) : view === 'orders' ? (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => downloadOrdersCsv(shownOrders)}
                disabled={shownOrders.length === 0}
                title={filtering ? 'Downloads only the orders that match the filter' : undefined}
              >
                Download CSV
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => loadOrders(adminKey)} disabled={loading}>
                {loading ? 'Refreshing…' : 'Refresh'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setView('loyalty')}>
                Loyalty cards
              </button>
              <button type="button" className="btn btn-ghost" onClick={handleViewTrash}>
                Trash
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost" onClick={loadTrash} disabled={trashLoading}>
                {trashLoading ? 'Refreshing…' : 'Refresh'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setView('orders')}>
                Back to Orders
              </button>
            </>
          )}
        </div>
      </div>
      {error && <p className="admin-error">{error}</p>}

      {view === 'loyalty' && <AdminLoyalty adminKey={adminKey} />}

      {view === 'orders' && orders && orders.length === 0 && <p>No orders yet.</p>}
      {view === 'orders' && orders && orders.length > 0 && (
        <div className="admin-order-filters" role="search" aria-label="Filter orders">
          <label className="admin-order-filter-search">
            Search
            <input type="search" placeholder="Order # or drink" value={filter.q} onChange={setFilterField('q')} />
          </label>
          <label>
            Drink
            <select value={filter.drink} onChange={setFilterField('drink')}>
              <option value="">All drinks</option>
              {drinkOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={filter.status} onChange={setFilterField('status')}>
              <option value="">All</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Payment
            <select value={filter.payment} onChange={setFilterField('payment')}>
              <option value="">All</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              <option value="none">Not set</option>
            </select>
          </label>
          <label>
            From
            <input type="date" value={filter.from} max={filter.to || undefined} onChange={setFilterField('from')} />
          </label>
          <label>
            To
            <input type="date" value={filter.to} min={filter.from || undefined} onChange={setFilterField('to')} />
          </label>
          <button type="button" className="btn btn-ghost admin-small" onClick={() => setFilter(EMPTY_ORDER_FILTER)} disabled={!filtering}>
            Clear filters
          </button>
          <p className="admin-order-filter-summary" aria-live="polite">
            {filtering ? `Showing ${shownOrders.length} of ${orders.length} orders` : `${orders.length} orders`} · {formatPeso(ordersTotal(shownOrders))}
          </p>
        </div>
      )}
      {view === 'orders' && orders && orders.length > 0 && shownOrders.length === 0 && <p>No orders match these filters.</p>}
      {view === 'orders' && shownOrders.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Order #</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th>Payment</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shownOrders.map((order) => (
                <tr key={order.order_number}>
                  <td>{formatTimestamp(order.created_at)}</td>
                  <td>{order.order_number}</td>
                  <td>{formatItems(order.items)}</td>
                  <td>{formatPeso(Number(order.total))}</td>
                  <td>
                    <select
                      className="admin-status-select"
                      aria-label={`Status of order ${order.order_number}`}
                      value={order.status}
                      onChange={(e) => handleStatusChange(order.order_number, e.target.value)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      className="admin-status-select"
                      aria-label={`Payment method of order ${order.order_number}`}
                      value={order.payment_method || ''}
                      onChange={(e) => handlePaymentMethodChange(order.order_number, e.target.value)}
                    >
                      <option value="">—</option>
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="admin-delete-btn"
                      aria-label={'Delete order ' + order.order_number}
                      onClick={() => handleDelete(order.order_number)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view === 'trash' && trashOrders && trashOrders.length === 0 && <p>Trash is empty.</p>}
      {view === 'trash' && trashOrders && trashOrders.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Deleted</th>
                <th>Order #</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {trashOrders.map((order) => (
                <tr key={order.order_number}>
                  <td>{formatTimestamp(order.deleted_at)}</td>
                  <td>{order.order_number}</td>
                  <td>{formatItems(order.items)}</td>
                  <td>{formatPeso(Number(order.total))}</td>
                  <td>{order.payment_method || '—'}</td>
                  <td className="admin-trash-actions">
                    <button
                      type="button"
                      className="admin-restore-btn"
                      aria-label={'Restore order ' + order.order_number}
                      onClick={() => handleRestore(order.order_number)}
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      className="admin-delete-btn"
                      aria-label={'Permanently delete order ' + order.order_number}
                      onClick={() => handleDeleteForever(order.order_number)}
                    >
                      Delete Forever
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
