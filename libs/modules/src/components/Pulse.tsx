import { useEffect, useRef } from 'react'

// Five animated strokes, authored in Lottie's shape-layer format.
export default function Pulse() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const container = ref.current!
    let closed = false
    let stop = () => {}
    import('lottie-web/build/player/lottie_light')
      .then(({ default: player }) => {
        if (closed) return
        const tint = getComputedStyle(container)
          .color.match(/[\d.]+/g)
          ?.slice(0, 3)
          .map(Number) ?? [255, 255, 255]
        const layers = [0, 1, 2, 3, 4].map((i) => ({
          ty: 4,
          ind: i + 1,
          ip: 0,
          op: 60,
          st: 0,
          sr: 1,
          ks: {
            o: { a: 0, k: 100 },
            r: { a: 0, k: 0 },
            a: { a: 0, k: [0, 0, 0] },
            p: { a: 0, k: [5 + i * 10, 20, 0] },
            s: {
              a: 1,
              k: Array.from({ length: 7 }, (_, j) => ({
                t: j * 10,
                s: [100, 25 + 70 * Math.abs(Math.sin(((j + i) * Math.PI) / 6)), 100],
                i: { x: [0.5], y: [1] },
                o: { x: [0.5], y: [0] },
              })),
            },
          },
          shapes: [
            { ty: 'rc', s: { a: 0, k: [5, 34] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 3 }, d: 1 },
            { ty: 'fl', c: { a: 0, k: [...tint.map((n) => n / 255), 1] }, o: { a: 0, k: 100 }, r: 1 },
          ],
        }))
        const anim = player.loadAnimation({
          container,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: { v: '5.9.0', fr: 30, ip: 0, op: 60, w: 50, h: 40, layers, assets: [] },
        })
        const obs = new IntersectionObserver(([e]) => (e.isIntersecting ? anim.play() : anim.pause()))
        obs.observe(container)
        stop = () => {
          obs.disconnect()
          anim.destroy()
        }
      })
      .catch(() => {})
    return () => {
      closed = true
      stop()
    }
  }, [])
  return <span ref={ref} aria-hidden="true" className="club-pulse" />
}
