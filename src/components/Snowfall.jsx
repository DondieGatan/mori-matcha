import { useEffect, useRef } from 'react'

// Gentle snow over the page. It never takes a click (pointer-events: none), stops while the tab is hidden, and is not drawn at all
// for people who ask their device for less motion.
export default function Snowfall() {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return undefined

    let width = 0
    let height = 0
    let flakes = []
    let frame = 0
    let last = 0

    function makeFlake(anywhere) {
      const crystal = Math.random() < 0.22
      return {
        x: Math.random() * width,
        y: anywhere ? Math.random() * height : -12,
        r: crystal ? 4 + Math.random() * 3.5 : 1.4 + Math.random() * 2.4,
        speed: 18 + Math.random() * 34, // pixels per second
        drift: 8 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.8,
        angle: Math.random() * Math.PI,
        crystal,
      }
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(70, Math.max(24, (width * height) / 16000)))
      flakes = Array.from({ length: count }, () => makeFlake(true))
    }

    function drawCrystal(f) {
      ctx.save()
      ctx.translate(f.x, f.y)
      ctx.rotate(f.angle)
      ctx.strokeStyle = 'rgba(150, 175, 196, 0.75)'
      ctx.lineWidth = 1.1
      ctx.lineCap = 'round'
      for (let i = 0; i < 3; i++) {
        ctx.rotate(Math.PI / 3)
        ctx.beginPath()
        ctx.moveTo(-f.r, 0)
        ctx.lineTo(f.r, 0)
        ctx.stroke()
      }
      ctx.restore()
    }

    function drawDot(f) {
      // A soft grey rim keeps a white flake visible on the cream background.
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.r + 0.9, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(140, 150, 160, 0.22)'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)'
      ctx.fill()
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - (last || now)) / 1000)
      last = now
      ctx.clearRect(0, 0, width, height)
      for (const f of flakes) {
        f.phase += dt
        f.y += f.speed * dt
        f.x += Math.sin(f.phase) * f.drift * dt
        f.angle += f.spin * dt
        if (f.y > height + 12) Object.assign(f, makeFlake(false))
        if (f.x < -12) f.x = width + 12
        if (f.x > width + 12) f.x = -12
        if (f.crystal) drawCrystal(f)
        else drawDot(f)
      }
      frame = requestAnimationFrame(tick)
    }

    function onVisibility() {
      cancelAnimationFrame(frame)
      last = 0
      if (!document.hidden) frame = requestAnimationFrame(tick)
    }

    resize()
    frame = requestAnimationFrame(tick)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return <canvas ref={canvasRef} className="snowfall" aria-hidden="true" />
}
