import type { BufferGeometry, Group, MeshStandardMaterial } from 'three'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Dumbbell, Rotate3D, RotateCcw, Sparkles } from 'lucide-react'
import { calculate1RM, plateBreakdown, PLATE_SIZES, type PlateKg } from '@config/fitnessMath'

const PLATE_RADIUS: Record<PlateKg, number> = {
  25: 1.48,
  20: 1.42,
  15: 1.26,
  10: 1.1,
  5: 0.88,
  2.5: 0.72,
}

const PLATE_WIDTH: Record<PlateKg, number> = {
  25: 0.24,
  20: 0.2,
  15: 0.17,
  10: 0.14,
  5: 0.11,
  2.5: 0.08,
}

export default function BarbellLab3D({ motion = true }: { motion?: boolean }) {
  const [targetKg, setTargetKg] = useState(100)
  const [liftInput, setLiftInput] = useState('70')
  const [repsInput, setRepsInput] = useState('8')
  const [ready, setReady] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const platesRef = useRef<PlateKg[]>([])
  const rebuildRef = useRef<(() => void) | null>(null)
  const impulseRef = useRef(0)

  const parsedLift = Number(liftInput)
  const liftKg = Number.isFinite(parsedLift) && parsedLift >= 20 ? Math.min(320, parsedLift) : 20
  const parsedReps = Number(repsInput)
  const reps = Number.isFinite(parsedReps) && parsedReps >= 1 ? Math.min(20, Math.round(parsedReps)) : 1

  const load = useMemo(() => plateBreakdown(targetKg), [targetKg])
  const rm = useMemo(() => calculate1RM(liftKg, reps), [liftKg, reps])

  useEffect(() => {
    platesRef.current = load.perSide
    impulseRef.current = 1
    rebuildRef.current?.()
  }, [load.perSide])

  useEffect(() => {
    if (!motion || !host.current) return
    const el = host.current
    let cleanup = () => {}
    let visible = false
    let started = false
    let disposed = false
    let run = () => {}

    async function mount() {
      const T = await import('three')
      if (disposed) return
      const canvas = document.createElement('canvas')
      if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) return

      const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
      const scene = new T.Scene()
      const camera = new T.PerspectiveCamera(34, 1.5, 0.1, 60)
      camera.position.set(0, 0.75, 9.4)
      camera.lookAt(0, 0, 0)

      const root = new T.Group()
      scene.add(root)

      const styles = getComputedStyle(el)
      const token = (name: string) => styles.getPropertyValue('--' + name).trim() || styles.getPropertyValue('--color-silver').trim()

      const chrome = new T.MeshStandardMaterial({ color: token('color-silver'), roughness: 0.18, metalness: 0.94 })
      const darkSteel = new T.MeshStandardMaterial({ color: token('plate-rubber'), roughness: 0.45, metalness: 0.55 })
      const plateMats: Record<PlateKg, MeshStandardMaterial> = {
        25: new T.MeshStandardMaterial({ color: token('plate-edge'), roughness: 0.36, metalness: 0.25 }),
        20: new T.MeshStandardMaterial({ color: token('color-primary'), roughness: 0.38, metalness: 0.28 }),
        15: new T.MeshStandardMaterial({ color: token('color-amber'), roughness: 0.4, metalness: 0.25 }),
        10: new T.MeshStandardMaterial({ color: token('color-lime'), roughness: 0.42, metalness: 0.24 }),
        5: new T.MeshStandardMaterial({ color: token('color-sky'), roughness: 0.42, metalness: 0.25 }),
        2.5: new T.MeshStandardMaterial({ color: token('plate-rubber'), roughness: 0.48, metalness: 0.45 }),
      }

      const staticGeos: BufferGeometry[] = []
      const addStatic = (geo: BufferGeometry, mat: MeshStandardMaterial, x = 0) => {
        staticGeos.push(geo)
        const mesh = new T.Mesh(geo, mat)
        mesh.rotation.z = Math.PI / 2
        mesh.position.x = x
        root.add(mesh)
        return mesh
      }

      // Main Olympic shaft + knurl rings + inner collars + sleeves
      addStatic(new T.CylinderGeometry(0.11, 0.11, 5.4, 28), chrome, 0)
      for (const side of [-1, 1]) {
        addStatic(new T.CylinderGeometry(0.118, 0.118, 1.35, 24), darkSteel, side * 1.45)
        addStatic(new T.CylinderGeometry(0.24, 0.24, 0.18, 28), chrome, side * 2.52)
        addStatic(new T.CylinderGeometry(0.165, 0.165, 1.85, 28), chrome, side * 3.48)
      }

      const platesGroup: Group = new T.Group()
      root.add(platesGroup)
      let dynamicGeos: BufferGeometry[] = []

      const rebuildPlates = () => {
        while (platesGroup.children.length) platesGroup.remove(platesGroup.children[0]!)
        dynamicGeos.forEach((g) => g.dispose())
        dynamicGeos = []

        const stack = platesRef.current
        for (const side of [-1, 1]) {
          let cursor = 2.66
          stack.forEach((kg) => {
            const radius = PLATE_RADIUS[kg]
            const width = PLATE_WIDTH[kg]
            const cx = side * (cursor + width / 2)

            const disc = new T.CylinderGeometry(radius, radius, width, 40)
            dynamicGeos.push(disc)
            const mesh = new T.Mesh(disc, plateMats[kg])
            mesh.rotation.z = Math.PI / 2
            mesh.position.x = cx
            mesh.userData = { targetX: cx, side }
            mesh.position.x = cx + side * 0.6
            platesGroup.add(mesh)

            // Raised rim bevel ring
            const rim = new T.TorusGeometry(radius * 0.88, 0.032, 10, 44)
            dynamicGeos.push(rim)
            const rimMesh = new T.Mesh(rim, darkSteel)
            rimMesh.rotation.y = Math.PI / 2
            rimMesh.position.x = cx + side * (width / 2 + 0.004)
            rimMesh.userData = { targetX: rimMesh.position.x, side }
            rimMesh.position.x += side * 0.6
            platesGroup.add(rimMesh)

            cursor += width + 0.035
          })

          // Lock collar hugging the loaded stack
          const collar = new T.CylinderGeometry(0.24, 0.24, 0.14, 24)
          dynamicGeos.push(collar)
          const collarMesh = new T.Mesh(collar, darkSteel)
          collarMesh.rotation.z = Math.PI / 2
          const targetCollarX = side * (cursor + 0.08)
          collarMesh.userData = { targetX: targetCollarX, side }
          collarMesh.position.x = targetCollarX + side * 0.35
          platesGroup.add(collarMesh)
        }
      }

      rebuildRef.current = rebuildPlates
      rebuildPlates()

      scene.add(new T.HemisphereLight(token('color-white'), token('color-black'), 1.35))
      const key = new T.DirectionalLight(token('color-white'), 3.1)
      key.position.set(-4, 6, 5)
      scene.add(key)
      const rimLight = new T.DirectionalLight(token('plate-edge'), 4.6)
      rimLight.position.set(5, 2, -4)
      scene.add(rimLight)

      el.appendChild(canvas)
      const resize = new ResizeObserver(() => {
        if (!el.clientWidth || !el.clientHeight) return
        const aspect = el.clientWidth / el.clientHeight
        camera.aspect = aspect
        camera.position.z = Math.max(10.2, 14.8 / Math.max(aspect, 0.72))
        camera.updateProjectionMatrix()
        renderer.setSize(el.clientWidth, el.clientHeight)
      })
      resize.observe(el)

      let frame = 0
      let yaw = -0.35
      let pitch = 0.16
      let dragging = false
      let px = 0
      let py = 0
      let phase = 0
      let last = 0

      canvas.onpointerdown = (e) => {
        dragging = true
        px = e.clientX
        py = e.clientY
        canvas.setPointerCapture(e.pointerId)
      }
      canvas.onpointermove = (e) => {
        if (!dragging) return
        yaw += (e.clientX - px) * 0.014
        pitch = Math.max(-0.55, Math.min(0.65, pitch + (e.clientY - py) * 0.01))
        px = e.clientX
        py = e.clientY
      }
      canvas.onlostpointercapture = () => {
        dragging = false
      }
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'ArrowRight') {
          yaw += 0.32
          e.preventDefault()
        } else if (e.key === 'ArrowLeft') {
          yaw -= 0.32
          e.preventDefault()
        }
      }
      el.addEventListener('keydown', onKey)

      const draw = (now: number) => {
        if (!visible || disposed) return
        if (now - last > 24) {
          last = now
          if (!dragging) phase += 0.011
          impulseRef.current *= 0.88
          const bounce = Math.sin(now * 0.025) * impulseRef.current * 0.07

          for (const child of platesGroup.children) {
            const tx = child.userData.targetX as number | undefined
            if (typeof tx === 'number') {
              child.position.x += (tx - child.position.x) * 0.22
            }
          }

          root.position.y = Math.sin(phase * 1.4) * 0.08 + bounce
          root.rotation.set(pitch + Math.cos(phase) * 0.04, yaw + Math.sin(phase) * 0.22, bounce * 0.35)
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
        resize.disconnect()
        el.removeEventListener('keydown', onKey)
        rebuildRef.current = null
        canvas.remove()
        staticGeos.forEach((g) => g.dispose())
        dynamicGeos.forEach((g) => g.dispose())
        chrome.dispose()
        darkSteel.dispose()
        Object.values(plateMats).forEach((m) => m.dispose())
        renderer.dispose()
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting)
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
      setReady(false)
    }
  }, [motion])

  const addPlatePair = (kg: PlateKg) => setTargetKg((cur) => Math.min(300, cur + kg * 2))

  return (
    <div className="lab-grid">
      <div className="lab-stage-card">
        <div
          ref={host}
          tabIndex={ready ? 0 : -1}
          role="img"
          aria-label={`Interactive 3D Olympic barbell loaded to ${load.actualKg} kilograms. Drag or use arrow keys to orbit.`}
          className="lab-canvas-host"
        >
          {(!motion || !ready) && (
            <img src="/images/deadlift.jpg" alt="Olympic barbell loading station" className="lab-fallback-img" loading="lazy" />
          )}
          <div className="lab-stage-hud">
            <span className="lab-weight-pill">
              <Dumbbell size={15} />
              <strong>{load.actualKg} KG</strong>
              <small>Bar 20kg + {load.actualKg - 20}kg</small>
            </span>
          </div>
          {motion && ready && (
            <span className="lab-drag-hint zone-hint">
              <Rotate3D size={15} /> Drag 360°
            </span>
          )}
        </div>

        <div className="lab-loader-controls">
          <div className="lab-slider-row">
            <label htmlFor="barbell-slider">Target Load</label>
            <input
              id="barbell-slider"
              type="range"
              min={20}
              max={240}
              step={5}
              value={targetKg}
              onChange={(e) => setTargetKg(Number(e.target.value))}
            />
            <button type="button" className="lab-reset-btn" onClick={() => setTargetKg(20)} aria-label="Reset barbell to empty 20 kg">
              <RotateCcw size={14} /> Reset
            </button>
          </div>
          <div className="lab-plate-chips" role="group" aria-label="Add plate pairs">
            {PLATE_SIZES.map((kg) => (
              <button key={kg} type="button" className="lab-chip" onClick={() => addPlatePair(kg)}>
                +{kg * 2} kg <em>({kg}×2)</em>
              </button>
            ))}
          </div>
          <p className="lab-stack-readout">
            <strong>Each side:</strong>{' '}
            {load.perSide.length > 0 ? load.perSide.map((p) => `${p}kg`).join(' · ') : 'Empty 20 kg Olympic bar'}
          </p>
        </div>
      </div>

      <div className="lab-rm-panel">
        <div className="lab-rm-head">
          <Sparkles size={16} />
          <span>1-Rep Max &amp; Training Zones</span>
        </div>
        <p className="lab-rm-sub">
          Enter any recent lift to estimate your 1RM and click a training zone to auto-load the 3D barbell.
        </p>

        <div className="lab-rm-inputs">
          <label>
            <span>Weight lifted (kg)</span>
            <input
              type="text"
              inputMode="decimal"
              value={liftInput}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
                setLiftInput(cleaned.slice(0, 6))
              }}
              onBlur={() => {
                const n = Number(liftInput)
                const clamped = Number.isFinite(n) && n > 0 ? Math.max(20, Math.min(320, n)) : 20
                setLiftInput(String(clamped))
              }}
            />
          </label>
          <label>
            <span>Reps completed</span>
            <input
              type="text"
              inputMode="numeric"
              value={repsInput}
              onChange={(e) => setRepsInput(e.target.value.replace(/\D/g, '').slice(0, 2))}
              onBlur={() => {
                const n = Number(repsInput)
                const clamped = Number.isFinite(n) && n > 0 ? Math.max(1, Math.min(20, Math.round(n))) : 1
                setRepsInput(String(clamped))
              }}
            />
          </label>
        </div>

        <div className="lab-rm-result">
          <span>Estimated 1RM</span>
          <strong>{rm.oneRm} KG</strong>
        </div>

        <div className="lab-zones-list">
          {rm.zones.map((z) => (
            <button
              key={z.id}
              type="button"
              className={'lab-zone-btn' + (load.actualKg === z.kg ? ' active' : '')}
              onClick={() => setTargetKg(z.kg)}
            >
              <div>
                <strong>{z.label}</strong>
                <span>{z.pct}% of 1RM · Click to load 3D bar</span>
              </div>
              <b>{z.kg} kg</b>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
