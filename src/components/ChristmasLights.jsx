// A string of twinkling bulbs hanging under the header (Christmas season only). Purely decorative.
const COLORS = ['red', 'gold', 'green', 'white']

export default function ChristmasLights({ count = 28 }) {
  return (
    <div className="xmas-lights" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={'xmas-bulb xmas-bulb-' + COLORS[i % COLORS.length]} style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} />
      ))}
    </div>
  )
}
