// Filters for the Orders list on the staff page. Pure functions, so they are easy to test.

export const EMPTY_ORDER_FILTER = { q: '', drink: '', status: '', payment: '', from: '', to: '' }

// The calendar day an order was placed, in the café's time zone (YYYY-MM-DD).
const MANILA_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' })
export function manilaDay(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : MANILA_DAY.format(d)
}

const itemsOf = (order) => (Array.isArray(order.items) ? order.items : [])

// Every drink name to offer in the Drink filter: the menu first, then any other names found in past orders.
export function drinkNames(menuNames, orders) {
  const names = [...menuNames]
  for (const o of orders || []) {
    for (const it of itemsOf(o)) {
      if (it && it.name && !names.includes(it.name)) names.push(it.name)
    }
  }
  return names
}

export function isFiltering(f) {
  return Object.keys(EMPTY_ORDER_FILTER).some((k) => String(f[k] || '').trim() !== '')
}

export function filterOrders(orders, f) {
  const q = String(f.q || '').trim().toLowerCase()
  return (orders || []).filter((o) => {
    const items = itemsOf(o)
    if (q) {
      const text = [o.order_number, ...items.map((it) => it && it.name)].join(' ').toLowerCase()
      if (!text.includes(q)) return false
    }
    if (f.drink && !items.some((it) => it && it.name === f.drink)) return false
    if (f.status && o.status !== f.status) return false
    if (f.payment === 'none' ? o.payment_method : f.payment && o.payment_method !== f.payment) return false
    const day = manilaDay(o.created_at)
    if (f.from && day < f.from) return false
    if (f.to && day > f.to) return false
    return true
  })
}

export function ordersTotal(orders) {
  return (orders || []).reduce((sum, o) => sum + (Number(o.total) || 0), 0)
}
