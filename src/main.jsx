import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import App from './App.jsx'
import AdminPage from './pages/AdminPage.jsx'
import PartyCartPage from './pages/PartyCartPage.jsx'
import CardPage from './pages/CardPage.jsx'
import Snowfall from './components/Snowfall.jsx'
import { SEASON } from './data/season.js'
import './styles/style.css'
import './styles/christmas.css'

const path = window.location.pathname.replace(/\/+$/, '')
const isAdmin = path === '/admin'
const isPartyCart = path === '/party-cart' || path === '/party-cart.html'
const isCard = path === '/card'

// The seasonal look is for customers; the staff page stays plain.
const season = isAdmin ? '' : SEASON
if (season) document.documentElement.dataset.season = season

// A card link keeps its secret after the #. Analytics must never record it, so every event is sent without the fragment.
const stripFragment = (event) => ({ ...event, url: event.url.split('#')[0] })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdmin ? <AdminPage /> : isCard ? <CardPage /> : isPartyCart ? <PartyCartPage /> : <App />}
    {season === 'christmas' && <Snowfall />}
    <Analytics beforeSend={stripFragment} />
  </StrictMode>,
)
