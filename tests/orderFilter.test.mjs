import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_ORDER_FILTER, drinkNames, filterOrders, isFiltering, manilaDay, ordersTotal } from '../src/data/orderFilter.js'

const ORDERS = [
  { order_number: 'MM-1201-1756', created_at: '2026-12-01T09:56:00Z', status: 'shipped', payment_method: 'GCash', total: '150',
    items: [{ name: 'Classic Hojicha', qty: 1, size: '12oz' }] },
  { order_number: 'MM-1201-1755', created_at: '2026-12-01T09:55:00Z', status: 'paid', payment_method: 'BDO', total: '200',
    items: [{ name: 'Strawberry Hojicha', qty: 1, size: '16oz' }] },
  { order_number: 'MM-1110-0244', created_at: '2026-11-09T18:44:00Z', status: 'pending', payment_method: null, total: '210',
    items: [{ name: 'Strawberry Matcha Latte', qty: 1 }] },
  { order_number: 'MM-0918-1812', created_at: '2026-09-18T10:12:00Z', status: 'shipped', payment_method: 'Cash', total: '370',
    items: [{ name: 'Matcha Sea Salt', qty: 1 }, { name: 'Classic Matcha Latte', qty: 1 }] },
]
const numbers = (list) => list.map((o) => o.order_number)
const f = (extra) => ({ ...EMPTY_ORDER_FILTER, ...extra })

test('no filter shows every order', () => {
  assert.equal(filterOrders(ORDERS, EMPTY_ORDER_FILTER).length, 4)
  assert.equal(isFiltering(EMPTY_ORDER_FILTER), false)
  assert.equal(isFiltering(f({ q: '  ' })), false)
  assert.equal(isFiltering(f({ status: 'paid' })), true)
})

test('search matches the order number or a drink name, ignoring case', () => {
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ q: 'hojicha' }))), ['MM-1201-1756', 'MM-1201-1755'])
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ q: '1110' }))), ['MM-1110-0244'])
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ q: 'SEA SALT' }))), ['MM-0918-1812'])
})

test('drink filter matches the exact drink, so Strawberry Hojicha is not Strawberry Matcha Latte', () => {
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ drink: 'Strawberry Hojicha' }))), ['MM-1201-1755'])
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ drink: 'Classic Matcha Latte' }))), ['MM-0918-1812'])
})

test('status and payment filters, including orders with no payment method yet', () => {
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ status: 'shipped' }))), ['MM-1201-1756', 'MM-0918-1812'])
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ payment: 'BDO' }))), ['MM-1201-1755'])
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ payment: 'none' }))), ['MM-1110-0244'])
})

test('dates are Manila calendar days, and filters combine', () => {
  assert.equal(manilaDay('2026-11-09T18:44:00Z'), '2026-11-10')   // 2:44 AM on 10 Nov in Manila
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ from: '2026-11-10' }))), ['MM-1201-1756', 'MM-1201-1755', 'MM-1110-0244'])
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ to: '2026-11-09' }))), ['MM-0918-1812'])
  assert.deepEqual(numbers(filterOrders(ORDERS, f({ from: '2026-12-01', to: '2026-12-01', status: 'shipped' }))), ['MM-1201-1756'])
})

test('the total adds up what is shown, and the drink list keeps the menu order then adds old names', () => {
  assert.equal(ordersTotal(filterOrders(ORDERS, f({ q: 'hojicha' }))), 350)
  assert.deepEqual(drinkNames(['Classic Hojicha', 'Matcha Sea Salt'], ORDERS),
    ['Classic Hojicha', 'Matcha Sea Salt', 'Strawberry Hojicha', 'Strawberry Matcha Latte', 'Classic Matcha Latte'])
})
