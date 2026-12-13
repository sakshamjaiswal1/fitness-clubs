import type { BufferGeometry } from 'three'
import { useEffect, useRef, useState } from 'react'
import { Rotate3D } from 'lucide-react'
import { site } from '@config/site'

export default function Plate() {
  const host = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const el = host.current!
    let cleanup = () => {},
      visible = false,
      started = false,
      disposed = false
    let run = () => {}
    async function mount() {
      const T = await import('three')
      if (disposed) return
      const canvas = document.createElement('canvas')
      if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) return
      const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
      const scene = new T.Scene(),
        camera = new T.PerspectiveCamera(34, 1, 0.1, 50)
      camera.position.z = 7.6
      const group = new T.Group()
      scene.add(group)
      const colors = getComputedStyle(el)
      const token = (name: string) => colors.getPropertyValue('--' + name).trim()
      const rubber = new T.MeshStandardMaterial({ color: token('plate-rubber'), roughness: 0.54, metalness: 0.28 })
      const metal = new T.MeshStandardMaterial({ color: token('color-silver'), roughness: 0.22, metalness: 0.94 })
      const accent = new T.MeshStandardMaterial({ color: token('plate-edge'), roughness: 0.35, metalness: 0.34 })
      const geometries = new Set<BufferGeometry>()
      function part(geo: BufferGeometry, mat: InstanceType<typeof T.Material>, z: number) {
        geometries.add(geo)
        const mesh = new T.Mesh(geo, mat)
        mesh.position.z = z
        group.add(mesh)
        return mesh
      }
      const body = new T.Shape()
      body.absarc(0, 0, 1.85, 0, Math.PI * 2, false)
      const hole = new T.Path()
      hole.absarc(0, 0, 0.26, 0, Math.PI * 2, true)
      body.holes.push(hole)
      part(
        new T.ExtrudeGeometry(body, {
          depth: 0.32,
          bevelSize: 0.04,
          bevelThickness: 0.04,
          bevelSegments: 5,
          curveSegments: 64,
        }),
        rubber,
        -0.16,
      )
      const ink = document.createElement('canvas')
      ink.width = ink.height = 1024
      const ctx = ink.getContext('2d')!
      ctx.translate(512, 512)
      ctx.fillStyle = token('color-white')
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '900 74px sans-serif'
      for (const word of [site.shortName.toUpperCase(), 'STRENGTH']) {
        const chars = Array.from(word)
        chars.forEach((char, i) => {
          ctx.save()
          ctx.rotate((i - (chars.length - 1) / 2) * Math.min(0.19, 2.2 / chars.length))
          ctx.fillText(char, 0, -340)
          ctx.restore()
        })
        ctx.rotate(Math.PI)
      }
      ctx.font = '900 85px sans-serif'
      ctx.fillText('20', -315, 0)
      ctx.fillText('KG', 315, 0)
      const map = new T.CanvasTexture(ink)
      map.colorSpace = T.SRGBColorSpace
      const print = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
      for (const face of [-1, 1]) {
        for (const [r, t, m] of [
          [1.79, 0.095, rubber],
          [1.63, 0.035, accent],
          [1.53, 0.024, rubber],
          [0.83, 0.038, rubber],
          [0.75, 0.022, accent],
          [0.35, 0.103, metal],
        ] as const)
          part(new T.TorusGeometry(r, t, 16, 100), m, face * 0.202)
        part(new T.PlaneGeometry(3.74, 3.74), print, face * 0.215).rotation.y = face < 0 ? Math.PI : 0
      }
      for (const z of [-0.12, 0, 0.12]) part(new T.TorusGeometry(1.873, 0.023, 8, 100), accent, z)
      scene.add(new T.HemisphereLight(token('color-white'), token('color-black'), 1.25))
      const rim = new T.DirectionalLight(token('plate-edge'), 5)
      rim.position.set(4, 2, -2)
      scene.add(rim)
      const key = new T.DirectionalLight(token('color-white'), 3)
      key.position.set(-3, 4, 3)
      scene.add(key)
      el.appendChild(canvas)
      const size = new ResizeObserver(() => {
        if (el.clientWidth) renderer.setSize(el.clientWidth, el.clientWidth)
      })
      size.observe(el)
      let frame = 0,
        angle = 0,
        drag = false,
        x = 0,
        tilt = 0,
        last = 0
      const down = (e: PointerEvent) => {
        drag = true
        x = e.clientX
        canvas.setPointerCapture(e.pointerId)
      }
      const move = (e: PointerEvent) => {
        if (drag) {
          angle += (e.clientX - x) * 0.018
          x = e.clientX
        }
      }
      const up = () => {
        drag = false
      }
      const rotate = (e: KeyboardEvent) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          angle += e.key === 'ArrowRight' ? 0.4 : -0.4
          e.preventDefault()
        }
      }
      canvas.onpointerdown = down
      canvas.onpointermove = move
      canvas.onlostpointercapture = up
      el.addEventListener('keydown', rotate)
      const draw = (now: number) => {
        if (!visible || disposed) return
        if (now - last > 30) {
          last = now
          if (!drag) tilt += 0.012
          group.rotation.set(
            0.14 + 0.12 * Math.cos(tilt),
            angle - 0.48 + 0.38 * Math.sin(tilt),
            -0.2 + 0.1 * Math.cos(tilt),
          )
          renderer.render(scene, camera)
        }
        frame = requestAnimationFrame(draw)
      }
      run = () => {
        cancelAnimationFrame(frame)
        if (visible) frame = requestAnimationFrame(draw)
      }
      run()
      setReady(true)
      cleanup = () => {
        cancelAnimationFrame(frame)
        size.disconnect()
        el.removeEventListener('keydown', rotate)
        canvas.remove()
        geometries.forEach((g) => g.dispose())
        ;[rubber, metal, accent, print, map, renderer].forEach((r) => r.dispose())
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !started) {
        started = true
        void mount().catch(() => setReady(false))
      }
      run()
    })
    observer.observe(el)
    return () => {
      disposed = true
      observer.disconnect()
      cleanup()
    }
  }, [])
  return (
    <div
      className="club-plate"
      ref={host}
      tabIndex={ready ? 0 : -1}
      role="img"
      aria-label="20 kg plate. Drag or use the arrow keys to rotate."
    >
      {!ready && <img src="/images/dumbbells.jpg" alt="Dumbbells" />}
      {ready && (
        <span>
          <Rotate3D size={17} /> Drag to rotate
        </span>
      )}
    </div>
  )
}
