import type { BufferGeometry, Mesh, MeshStandardMaterial } from 'three'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Flame, Rotate3D } from 'lucide-react'
import type { FitnessGoal } from '@config/fitnessMath'

interface TrainingZone {
  id: 'push' | 'pull' | 'core' | 'legs' | 'cardio'
  label: string
  tagline: string
  yaw: number
  beaconPos: [number, number, number]
  goal: FitnessGoal
  equipment: string[]
  moves: string[]
}

const ZONES: TrainingZone[] = [
  {
    id: 'push',
    label: 'Chest & Push',
    tagline: 'Upper-body pressing power & sculpted shoulders',
    yaw: 0.15,
    beaconPos: [0, 1.05, 0.56],
    goal: 'muscle_gain',
    equipment: ['Olympic Flat & Incline Benches', 'Dumbbell Rack (2.5–45 kg)', 'Cable Crossover Station'],
    moves: ['Incline Dumbbell Press · 4×10', 'Seated Overhead Press · 3×10', 'Cable Chest Fly · 3×15'],
  },
  {
    id: 'pull',
    label: 'Back & Pull',
    tagline: 'Posture strength, wide lats & grip endurance',
    yaw: Math.PI - 0.18,
    beaconPos: [0, 1.05, -0.56],
    goal: 'strength',
    equipment: ['Lat Pulldown & Seated Row', 'Assisted Pull-Up Rig', 'T-Bar & Barbell Platforms'],
    moves: ['Wide-Grip Lat Pulldown · 4×10', 'Chest-Supported Row · 3×12', 'Face Pulls · 3×15'],
  },
  {
    id: 'core',
    label: 'Core & Mobility',
    tagline: 'Spine stability, flexibility & injury-proof movement',
    yaw: -0.45,
    beaconPos: [0, 0.38, 0.44],
    goal: 'mobility',
    equipment: ['Functional Turf & Kettlebells', 'Cable Rotation Anchors', 'Mobility Mats & Foam Rollers'],
    moves: ['Hanging Knee Raises · 3×12', 'Cable Woodchoppers · 3×12/side', 'Thoracic Openers · 2×60s'],
  },
  {
    id: 'legs',
    label: 'Legs & Power',
    tagline: 'Explosive lower-body drive & metabolic output',
    yaw: 0.52,
    beaconPos: [0.36, -0.75, 0.35],
    goal: 'strength',
    equipment: ['Power Squat Racks', '45° Leg Press & Hack Squat', 'Hamstring & Calf Machines'],
    moves: ['Barbell Back Squat · 4×8', 'Romanian Deadlift · 3×10', 'Walking Lunges · 3×12/leg'],
  },
  {
    id: 'cardio',
    label: 'Cardio & Conditioning',
    tagline: 'Heart health, stamina & sustainable calorie burn',
    yaw: -0.85,
    beaconPos: [-0.36, 1.12, 0.38],
    goal: 'fat_loss',
    equipment: ['Commercial Treadmills', 'Elliptical & Spin Bikes', 'HIIT Conditioning Zone'],
    moves: ['Incline Walk Intervals · 15 min', 'Zone-2 Steady Run · 20 min', 'Sprint Bike Finishers · 8 rounds'],
  },
]

export default function BodyZone3D({
  motion = true,
  onBookTrial,
}: {
  motion?: boolean
  onBookTrial?: (preset: { goal: FitnessGoal; plan?: string }) => void
}) {
  const [activeId, setActiveId] = useState<TrainingZone['id']>('push')
  const [ready, setReady] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const activeRef = useRef(activeId)
  const targetYawRef = useRef(ZONES[0]!.yaw)

  const zone = ZONES.find((z) => z.id === activeId) ?? ZONES[0]!

  useEffect(() => {
    activeRef.current = activeId
    targetYawRef.current = zone.yaw
  }, [activeId, zone.yaw])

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
      const camera = new T.PerspectiveCamera(34, 1, 0.1, 50)
      camera.position.set(0, 0.18, 8.9)
      camera.lookAt(0, -0.02, 0)

      const styles = getComputedStyle(el)
      const token = (name: string) => styles.getPropertyValue('--' + name).trim() || styles.getPropertyValue('--color-silver').trim()

      const root = new T.Group()
      scene.add(root)

      const bodyMat = new T.MeshStandardMaterial({
        color: token('plate-rubber'),
        roughness: 0.42,
        metalness: 0.52,
        flatShading: true,
      })
      const wireMat = new T.MeshStandardMaterial({
        color: token('color-silver'),
        roughness: 0.35,
        metalness: 0.7,
        wireframe: true,
        transparent: true,
        opacity: 0.16,
      })
      const ringMat = new T.MeshStandardMaterial({
        color: token('plate-edge'),
        emissive: token('plate-edge'),
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.4,
      })

      const geos: BufferGeometry[] = []
      const addPart = (geo: BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => {
        geos.push(geo)
        const solid = new T.Mesh(geo, bodyMat)
        solid.position.set(x, y, z)
        solid.rotation.set(rx, 0, rz)
        root.add(solid)

        const wire = new T.Mesh(geo, wireMat)
        wire.position.set(x, y, z)
        wire.rotation.set(rx, 0, rz)
        wire.scale.setScalar(1.015)
        root.add(wire)
      }

      // Sculptural faceted athlete form (head, chest, waist, pelvis, arms, legs)
      addPart(new T.IcosahedronGeometry(0.36, 1), 0, 1.98, 0)
      addPart(new T.CylinderGeometry(0.68, 0.48, 0.92, 8), 0, 1.06, 0)
      addPart(new T.CylinderGeometry(0.46, 0.42, 0.52, 8), 0, 0.36, 0)
      addPart(new T.CylinderGeometry(0.48, 0.44, 0.34, 8), 0, -0.05, 0)
      for (const side of [-1, 1]) {
        // Shoulders + Upper Arms + Forearms
        addPart(new T.DodecahedronGeometry(0.24, 0), side * 0.82, 1.38, 0)
        addPart(new T.CapsuleGeometry(0.15, 0.58, 4, 8), side * 0.92, 0.9, 0.04, 0, side * 0.12)
        addPart(new T.CapsuleGeometry(0.12, 0.52, 4, 8), side * 1.02, 0.25, 0.14, -0.18, side * 0.05)
        // Thighs + Calves
        addPart(new T.CapsuleGeometry(0.21, 0.72, 4, 8), side * 0.31, -0.68, 0.02, 0, -side * 0.05)
        addPart(new T.CapsuleGeometry(0.15, 0.7, 4, 8), side * 0.35, -1.55, -0.04, 0, 0)
      }

      // Glowing holographic turntable pedestal rings
      const baseRing = new T.TorusGeometry(1.55, 0.032, 12, 72)
      geos.push(baseRing)
      const baseMesh = new T.Mesh(baseRing, ringMat)
      baseMesh.rotation.x = Math.PI / 2
      baseMesh.position.y = -2.06
      root.add(baseMesh)

      const haloRing = new T.TorusGeometry(1.22, 0.015, 8, 64)
      geos.push(haloRing)
      const haloMesh = new T.Mesh(haloRing, wireMat)
      haloMesh.rotation.x = Math.PI / 2
      haloMesh.position.y = -2.06
      root.add(haloMesh)

      // Zone beacons
      const beacons: { id: TrainingZone['id']; mesh: Mesh; mat: MeshStandardMaterial }[] = []
      const beaconGeo = new T.OctahedronGeometry(0.17, 1)
      geos.push(beaconGeo)
      for (const z of ZONES) {
        const mat = new T.MeshStandardMaterial({
          color: token('plate-edge'),
          emissive: token('plate-edge'),
          emissiveIntensity: 0.4,
          roughness: 0.2,
          metalness: 0.3,
        })
        const mesh = new T.Mesh(beaconGeo, mat)
        mesh.position.set(...z.beaconPos)
        root.add(mesh)
        beacons.push({ id: z.id, mesh, mat })
      }

      const focusLight = new T.PointLight(token('plate-edge'), 4.5, 5)
      focusLight.position.set(...ZONES[0]!.beaconPos)
      root.add(focusLight)

      scene.add(new T.HemisphereLight(token('color-white'), token('color-black'), 1.2))
      const key = new T.DirectionalLight(token('color-white'), 2.8)
      key.position.set(-3, 5, 5)
      scene.add(key)
      const backRim = new T.DirectionalLight(token('plate-edge'), 3.8)
      backRim.position.set(4, 2, -4)
      scene.add(backRim)

      el.appendChild(canvas)
      const resize = new ResizeObserver(() => {
        if (!el.clientWidth || !el.clientHeight) return
        const aspect = el.clientWidth / el.clientHeight
        camera.aspect = aspect
        camera.position.z = Math.max(8.8, 9.4 / Math.max(aspect, 0.78))
        camera.updateProjectionMatrix()
        renderer.setSize(el.clientWidth, el.clientHeight)
      })
      resize.observe(el)

      let frame = 0
      let yaw = ZONES[0]!.yaw
      let dragging = false
      let px = 0
      let manualOffset = 0
      let last = 0

      canvas.onpointerdown = (e) => {
        dragging = true
        px = e.clientX
        canvas.setPointerCapture(e.pointerId)
      }
      canvas.onpointermove = (e) => {
        if (!dragging) return
        manualOffset += (e.clientX - px) * 0.014
        px = e.clientX
      }
      canvas.onlostpointercapture = () => {
        dragging = false
      }

      const draw = (now: number) => {
        if (!visible || disposed) return
        if (now - last > 24) {
          last = now
          const desired = targetYawRef.current + manualOffset
          yaw += (desired - yaw) * 0.08
          if (!dragging) manualOffset *= 0.992

          root.rotation.y = yaw + Math.sin(now * 0.0008) * 0.14
          baseMesh.rotation.z = now * 0.0006

          const curId = activeRef.current
          for (const b of beacons) {
            const on = b.id === curId
            const pulse = on ? 1.25 + Math.sin(now * 0.007) * 0.18 : 0.72
            b.mesh.scale.setScalar(pulse)
            b.mesh.rotation.y = now * 0.0025
            b.mat.emissiveIntensity = on ? 1.8 : 0.25
            if (on) focusLight.position.copy(b.mesh.position)
          }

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
        canvas.remove()
        geos.forEach((g) => g.dispose())
        bodyMat.dispose()
        wireMat.dispose()
        ringMat.dispose()
        beacons.forEach((b) => b.mat.dispose())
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

  return (
    <div className="zone-explorer">
      <div className="zone-3d-shell">
        <div
          ref={host}
          role="img"
          aria-label={`Interactive 3D training zone model highlighting ${zone.label}. Drag to rotate.`}
          className="zone-canvas-host"
        >
          {(!motion || !ready) && (
            <img src="/images/training.jpg" alt={zone.label} className="lab-fallback-img" loading="lazy" />
          )}
          {motion && ready && (
            <span className="lab-drag-hint zone-hint">
              <Rotate3D size={15} /> Drag to inspect 360°
            </span>
          )}
        </div>
        <div className="zone-pills" role="tablist" aria-label="Select muscle group">
          {ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              role="tab"
              aria-selected={z.id === activeId}
              className={'zone-pill' + (z.id === activeId ? ' active' : '')}
              onClick={() => setActiveId(z.id)}
            >
              {z.label}
            </button>
          ))}
        </div>
      </div>

      <div className="zone-detail">
        <span className="zone-kicker">
          <Flame size={14} /> Active Training Zone
        </span>
        <h3>{zone.label}</h3>
        <p className="zone-tagline">{zone.tagline}</p>

        <div className="zone-columns">
          <div>
            <h4>Club Equipment</h4>
            <ul>
              {zone.equipment.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4>Starter Protocol</h4>
            <ul>
              {zone.moves.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        </div>

        {onBookTrial && (
          <button
            type="button"
            className="club-button zone-cta"
            onClick={() => onBookTrial({ goal: zone.goal })}
          >
            Book Free {zone.label} Trial <ArrowUpRight size={19} />
          </button>
        )}
      </div>
    </div>
  )
}
