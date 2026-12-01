import { isChristmas } from '../data/season'

export default function Footer() {
  return (
    <footer className="footer">
      {isChristmas && <p className="footer-greeting">Merry Christmas and a happy New Year from all of us at Mori Matcha</p>}
      <p>
        MORI MATCHA &copy; 2026 &middot; <a href="/card">My loyalty card</a>
      </p>
    </footer>
  )
}
