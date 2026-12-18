import type { AnimationAction, AnimationClip, AnimationMixer, BufferGeometry, Material, Object3D } from 'three'
import { useEffect, useRef, useState } from 'react'
import { Box, Dumbbell, Eye, Gauge, Loader2, Pause, Play, Rotate3D, Video } from 'lucide-react'
import {
  ANIMATION_LABELS,
  getExerciseModelMeta,
  inferExerciseDetails,
  inferExerciseVideo,
  MUSCLE_GROUP_LABELS_HI,
  type ExerciseAnimKind,
  type ExerciseModelId,
  type MuscleGroup,
} from '@config/exerciseAndRecipeLibrary'
import { Button, Dialog } from '@/components/ui'
import { VelocityScrubber } from '@/components/interactions'
import type { MessageLang } from '@/lib/types'
import { cn } from '@/lib/utils'

type CameraAngle = 'iso' | 'side' | 'front'
type StudioMode = '3d' | 'video'

const ANGLE_AZIMUTH: Record<CameraAngle, number> = {
  iso: 0.62,
  side: Math.PI / 2,
  front: 0.04,
}

// In-memory ArrayBuffer cache so switching back to a viewed GLB is instant (0ms network)
const glbBufferCache = new Map<string, Promise<ArrayBuffer>>()

function fetchGlbBuffer(url: string): Promise<ArrayBuffer> {
  let pending = glbBufferCache.get(url)
  if (!pending) {
    pending = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`Failed to load 3D model (${res.status})`)
      return res.arrayBuffer()
    })
    pending.catch(() => glbBufferCache.delete(url))
    glbBufferCache.set(url, pending)
  }
  return pending
}

export interface Exercise3DViewerProps {
  modelId?: ExerciseModelId
  animation?: ExerciseAnimKind
  videoUrl?: string
  videoCredit?: string
  defaultMode?: StudioMode
  title?: string
  hindiTitle?: string
  muscleGroup?: MuscleGroup | string
  equipment?: string
  cue?: string
  hindiCue?: string
  lang?: MessageLang
  fallbackImage?: string
  compact?: boolean
  className?: string
}

/**
 * Dual-mode Exercise Form Studio combining:
 * 1) Real-time Three.js PBR rendering of OpenGym3D rigged anatomical `.glb` models
 *    (ACES Filmic, RoomEnvironment IBL, soft contact shadows, 360° OrbitControls, frame scrubber)
 * 2) Real open-source human demonstration `.webm` videos (FitnessScape / Your Move / Wikimedia CC)
 *    with synced Play/Pause, 0.5×–1.4× speed control, and instant switching.
 */
export function Exercise3DViewer({
  modelId,
  animation = 'squat',
  videoUrl,
  videoCredit,
  defaultMode = 'video',
  title,
  hindiTitle,
  muscleGroup,
  equipment,
  cue,
  hindiCue,
  lang = 'en',
  fallbackImage,
  compact = false,
  className,
}: Exercise3DViewerProps) {
  const resolved = getExerciseModelMeta(modelId, animation)
  const inferredVideo = inferExerciseVideo(title ?? resolved.label, resolved.id)
  const activeVideoUrl = videoUrl || inferredVideo.videoUrl
  const activeVideoCredit = videoCredit || inferredVideo.credit
  const previewThumb = fallbackImage || resolved.thumbUrl

  const hostRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [mode, setMode] = useState<StudioMode>(defaultMode)
  const [hasActivated3d, setHasActivated3d] = useState(defaultMode === '3d')
  const [loading, setLoading] = useState(true)
  const [webglFailed, setWebglFailed] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<0.5 | 1 | 1.4>(1)
  const [angle, setAngle] = useState<CameraAngle>('iso')
  const [scrubPct, setScrubPct] = useState(0)

  const modeRef = useRef<StudioMode>(mode)
  const playingRef = useRef(playing)
  const speedRef = useRef(speed)
  const modelUrlRef = useRef(resolved.modelUrl)
  const scrubHandlerRef = useRef<((pct: number) => void) | null>(null)
  const cameraPresetRef = useRef<((preset: CameraAngle) => void) | null>(null)
  const loadModelFnRef = useRef<((url: string) => void) | null>(null)

  useEffect(() => {
    modeRef.current = mode
  }, [mode])

  useEffect(() => {
    playingRef.current = playing
    const vid = videoRef.current
    if (vid && mode === 'video') {
      if (playing) {
        void vid.play().catch(() => {})
      } else {
        vid.pause()
      }
    }
  }, [mode, playing])

  useEffect(() => {
    speedRef.current = speed
    const vid = videoRef.current
    if (vid) vid.playbackRate = speed
  }, [speed])

  useEffect(() => {
    modelUrlRef.current = resolved.modelUrl
    if (loadModelFnRef.current) {
      loadModelFnRef.current(resolved.modelUrl)
    }
  }, [resolved.modelUrl])

  useEffect(() => {
    if (cameraPresetRef.current) {
      cameraPresetRef.current(angle)
    }
  }, [angle])

  useEffect(() => {
    const vid = videoRef.current
    if (!vid) return
    vid.playbackRate = speedRef.current
    if (mode === 'video' && playingRef.current) {
      void vid.play().catch(() => {})
    } else {
      vid.pause()
    }
  }, [activeVideoUrl, mode])

  useEffect(() => {
    if (!hasActivated3d) return
    const el = hostRef.current
    if (!el) return
    let disposed = false
    let cleanup = () => {}

    async function mount() {
      const [T, { GLTFLoader }, { OrbitControls }, { RoomEnvironment }, { MeshoptDecoder }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/controls/OrbitControls.js'),
        import('three/examples/jsm/environments/RoomEnvironment.js'),
        import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      ])
      if (disposed || !el) return

      const canvas = document.createElement('canvas')
      if (!canvas.getContext('webgl2', { alpha: true, antialias: true })) {
        setWebglFailed(true)
        setLoading(false)
        return
      }

      const renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.18
      renderer.outputColorSpace = T.SRGBColorSpace
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFSoftShadowMap

      const scene = new T.Scene()

      // Studio HDRI softbox lighting via PMREMGenerator + RoomEnvironment
      const pmrem = new T.PMREMGenerator(renderer)
      const roomEnv = new RoomEnvironment()
      const envTarget = pmrem.fromScene(roomEnv, 0.04)
      scene.environment = envTarget.texture
      roomEnv.dispose()

      const styles = getComputedStyle(document.documentElement)
      const tok = (name: string, fallbackVar = '--color-silver') =>
        styles.getPropertyValue(name).trim() || styles.getPropertyValue(fallbackVar).trim()

      const primaryColor = tok('--color-primary', '--color-ember')
      const silverColor = tok('--color-silver')
      const steelColor = tok('--color-steel', '--plate-rubber')
      const whiteColor = tok('--color-white')
      const blackColor = tok('--color-black')

      // Three-Point Studio Light Rig + Soft Shadow Key
      const hemi = new T.HemisphereLight(whiteColor, steelColor, 0.95)
      scene.add(hemi)

      const keyLight = new T.DirectionalLight(whiteColor, 1.85)
      keyLight.position.set(2.8, 5.2, 3.8)
      keyLight.castShadow = true
      keyLight.shadow.mapSize.set(1024, 1024)
      keyLight.shadow.camera.near = 0.5
      keyLight.shadow.camera.far = 15
      const d = 2.6
      keyLight.shadow.camera.left = -d
      keyLight.shadow.camera.right = d
      keyLight.shadow.camera.top = d
      keyLight.shadow.camera.bottom = -d
      keyLight.shadow.bias = -0.0004
      scene.add(keyLight)

      const rimLight = new T.DirectionalLight(primaryColor, 1.65)
      rimLight.position.set(-3.4, 2.6, -3.2)
      scene.add(rimLight)

      const fillLight = new T.DirectionalLight(whiteColor, 0.65)
      fillLight.position.set(-2.5, 1.8, 2.8)
      scene.add(fillLight)

      // Studio Stage Floor (receives soft contact shadow + club accent ring)
      const staticGeos: BufferGeometry[] = []
      const staticMats: Material[] = []
      const addStaticGeo = <G extends BufferGeometry>(g: G): G => {
        staticGeos.push(g)
        return g
      }
      const addStaticMat = <M extends Material>(m: M): M => {
        staticMats.push(m)
        return m
      }

      const shadowFloor = new T.Mesh(
        addStaticGeo(new T.CircleGeometry(2.6, 48)),
        addStaticMat(new T.ShadowMaterial({ color: blackColor, opacity: 0.42 })),
      )
      shadowFloor.rotation.x = -Math.PI / 2
      shadowFloor.position.y = 0.002
      shadowFloor.receiveShadow = true
      scene.add(shadowFloor)

      const stageDisc = new T.Mesh(
        addStaticGeo(new T.CylinderGeometry(1.52, 1.56, 0.03, 56)),
        addStaticMat(
          new T.MeshStandardMaterial({
            color: steelColor,
            roughness: 0.78,
            metalness: 0.22,
            transparent: true,
            opacity: 0.48,
          }),
        ),
      )
      stageDisc.position.y = -0.016
      stageDisc.receiveShadow = true
      scene.add(stageDisc)

      const stageRing = new T.Mesh(
        addStaticGeo(new T.TorusGeometry(1.52, 0.016, 12, 72)),
        addStaticMat(
          new T.MeshStandardMaterial({
            color: primaryColor,
            emissive: primaryColor,
            emissiveIntensity: 0.55,
            roughness: 0.3,
            metalness: 0.5,
          }),
        ),
      )
      stageRing.rotation.x = Math.PI / 2
      stageRing.position.y = 0.005
      scene.add(stageRing)

      const innerRing = new T.Mesh(
        addStaticGeo(new T.TorusGeometry(1.08, 0.008, 8, 56)),
        addStaticMat(
          new T.MeshStandardMaterial({
            color: silverColor,
            transparent: true,
            opacity: 0.22,
            roughness: 0.45,
            metalness: 0.5,
          }),
        ),
      )
      innerRing.rotation.x = Math.PI / 2
      innerRing.position.y = 0.004
      scene.add(innerRing)

      const camera = new T.PerspectiveCamera(36, 1, 0.05, 50)
      camera.position.set(1.6, 1.35, 2.55)

      const controls = new OrbitControls(camera, canvas)
      controls.enableDamping = true
      controls.dampingFactor = 0.075
      controls.enablePan = false
      controls.minDistance = 1.35
      controls.maxDistance = 5.4
      controls.minPolarAngle = 0.22
      controls.maxPolarAngle = Math.PI / 2 - 0.03
      controls.target.set(0, 0.88, 0)
      controls.update()

      el.appendChild(canvas)
      const resize = new ResizeObserver(() => {
        if (!el.clientWidth || !el.clientHeight) return
        camera.aspect = el.clientWidth / el.clientHeight
        camera.updateProjectionMatrix()
        renderer.setSize(el.clientWidth, el.clientHeight)
      })
      resize.observe(el)

      const loader = new GLTFLoader()
      await MeshoptDecoder.ready
      loader.setMeshoptDecoder(MeshoptDecoder)

      let activeRoot: Object3D | null = null
      let mixer: AnimationMixer | null = null
      let mainAction: AnimationAction | null = null
      let mainClip: AnimationClip | null = null
      let loadSeq = 0
      let baseDist = 2.95
      let baseTargetY = 0.88
      let baseElevY = 1.38

      const disposeObject = (root: Object3D) => {
        root.traverse((obj) => {
          const mesh = obj as { geometry?: BufferGeometry; material?: Material | Material[] }
          if (mesh.geometry) mesh.geometry.dispose()
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose())
          } else if (mesh.material) {
            mesh.material.dispose()
          }
        })
      }

      const applyCameraPreset = (preset: CameraAngle) => {
        const az = ANGLE_AZIMUTH[preset]
        camera.position.set(Math.sin(az) * baseDist, baseElevY, Math.cos(az) * baseDist)
        controls.target.set(0, baseTargetY, 0)
        controls.update()
      }
      cameraPresetRef.current = applyCameraPreset

      scrubHandlerRef.current = (pct: number) => {
        if (!mixer || !mainAction || !mainClip) return
        const targetTime = (Math.max(0, Math.min(100, pct)) / 100) * mainClip.duration
        mixer.setTime(targetTime)
      }

      const loadGlb = async (url: string) => {
        const mySeq = ++loadSeq
        setLoading(true)
        try {
          const buffer = await fetchGlbBuffer(url)
          if (disposed || mySeq !== loadSeq) return
          const gltf = await loader.parseAsync(buffer.slice(0), '')
          if (disposed || mySeq !== loadSeq) {
            disposeObject(gltf.scene)
            return
          }

          if (activeRoot) {
            scene.remove(activeRoot)
            disposeObject(activeRoot)
            activeRoot = null
          }
          if (mixer) {
            mixer.stopAllAction()
            mixer = null
          }

          const model = gltf.scene
          model.traverse((obj) => {
            const mesh = obj as {
              isMesh?: boolean
              castShadow?: boolean
              receiveShadow?: boolean
              material?: Material | Material[]
            }
            if (mesh.isMesh) {
              mesh.castShadow = true
              mesh.receiveShadow = true
              const matList = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
              for (const m of matList) {
                const std = m as {
                  name?: string
                  roughness?: number
                  metalness?: number
                  envMapIntensity?: number
                }
                if (std.name === 'Steel') {
                  std.metalness = 0.85
                  std.roughness = 0.24
                  std.envMapIntensity = 1.4
                } else if (std.name === 'Iron') {
                  std.metalness = 0.45
                  std.roughness = 0.48
                  std.envMapIntensity = 1.15
                } else {
                  std.roughness = 0.48
                  std.metalness = 0.05
                  std.envMapIntensity = 0.95
                }
              }
            }
          })

          const box = new T.Box3().setFromObject(model)
          const size = new T.Vector3()
          const center = new T.Vector3()
          box.getSize(size)
          box.getCenter(center)

          model.position.x -= center.x
          model.position.z -= center.z
          model.position.y -= box.min.y
          scene.add(model)
          activeRoot = model

          const height = Math.max(0.45, size.y)
          const span = Math.max(height, size.x * 0.82, size.z * 0.82)
          baseTargetY = height * 0.48
          baseDist = Math.max(2.15, Math.min(3.85, span * 1.85))
          baseElevY = Math.max(0.75, baseTargetY + span * 0.28)
          applyCameraPreset(angle)

          if (gltf.animations && gltf.animations.length > 0) {
            mixer = new T.AnimationMixer(model)
            mainClip = gltf.animations.reduce(
              (best, curr) => (curr.duration > best.duration ? curr : best),
              gltf.animations[0]!,
            )
            mainAction = null
            for (const clip of gltf.animations) {
              const act = mixer.clipAction(clip)
              act.setLoop(T.LoopRepeat, Infinity).play()
              if (clip === mainClip) mainAction = act
            }
            mixer.update(0)
          }

          setScrubPct(0)
          setLoading(false)
        } catch {
          if (!disposed && mySeq === loadSeq) {
            setLoading(false)
          }
        }
      }

      loadModelFnRef.current = (url: string) => {
        void loadGlb(url)
      }
      void loadGlb(modelUrlRef.current)

      let frame = 0
      let prevNow = performance.now()
      let lastScrubSync = 0

      const tick = (now: number) => {
        if (disposed) return
        const dt = Math.min(0.05, (now - prevNow) / 1000)
        prevNow = now

        // Pause WebGL rendering when user switched to Video mode (saves battery/GPU!)
        if (modeRef.current === '3d') {
          if (mixer && playingRef.current) {
            mixer.update(dt * speedRef.current)
            if (mainAction && mainClip && mainClip.duration > 0 && now - lastScrubSync > 90) {
              lastScrubSync = now
              const pct = Math.round(((mainAction.time % mainClip.duration) / mainClip.duration) * 100)
              setScrubPct(pct)
            }
          }
          controls.update()
          renderer.render(scene, camera)
        }
        frame = requestAnimationFrame(tick)
      }

      frame = requestAnimationFrame(tick)

      cleanup = () => {
        cancelAnimationFrame(frame)
        resize.disconnect()
        controls.dispose()
        if (mixer) mixer.stopAllAction()
        if (activeRoot) {
          scene.remove(activeRoot)
          disposeObject(activeRoot)
        }
        staticGeos.forEach((g) => g.dispose())
        staticMats.forEach((m) => m.dispose())
        envTarget.dispose()
        pmrem.dispose()
        canvas.remove()
        renderer.dispose()
        loadModelFnRef.current = null
        scrubHandlerRef.current = null
        cameraPresetRef.current = null
      }
    }

    void mount().catch(() => {
      if (!disposed) {
        setWebglFailed(true)
        setLoading(false)
      }
    })

    return () => {
      disposed = true
      cleanup()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActivated3d])

  const handleScrub = (nextPct: number) => {
    setPlaying(false)
    setScrubPct(nextPct)
    if (mode === 'video') {
      const vid = videoRef.current
      if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
        vid.pause()
        vid.currentTime = (nextPct / 100) * vid.duration
      }
    } else {
      scrubHandlerRef.current?.(nextPct)
    }
  }

  return (
    <div
      className={cn(
        'relative flex min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-line bg-ink/90',
        className,
      )}
    >
      {/* Top Studio Header: Real Video (Default) <-> 3D Anatomy (Alternative) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft bg-coal/90 px-3 py-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-line-soft bg-ink p-0.5">
          <button
            type="button"
            onClick={() => setMode('video')}
            className={cn(
              'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-mono text-[11px] font-semibold transition-colors',
              mode === 'video' ? 'bg-primary text-white' : 'text-mute hover:text-white',
            )}
          >
            <Video className="size-3.5" />
            Real Video
          </button>
          <button
            type="button"
            onClick={() => {
              setHasActivated3d(true)
              setMode('3d')
            }}
            className={cn(
              'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-mono text-[11px] font-semibold transition-colors',
              mode === '3d' ? 'bg-primary text-white' : 'text-mute hover:text-white',
            )}
          >
            <Box className="size-3.5" />
            3D Anatomy
          </button>
        </div>

        {mode === '3d' ? (
          <div className="flex items-center gap-1">
            {(['iso', 'side', 'front'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAngle(preset)}
                className={cn(
                  'cursor-pointer rounded-md px-2 py-1 font-mono text-[10px] font-semibold uppercase transition-colors',
                  angle === preset ? 'bg-iron text-white' : 'bg-ink/70 text-mute hover:text-white',
                )}
              >
                {preset === 'iso' ? '3/4' : preset}
              </button>
            ))}
          </div>
        ) : (
          <span className="truncate font-mono text-[10.5px] text-mute">{activeVideoCredit}</span>
        )}
      </div>

      {/* Viewport Stage (Holds both 3D WebGL canvas & HD Video Player cleanly) */}
      <div
        className={cn(
          'relative w-full overflow-hidden bg-gradient-to-b from-steel/25 via-ink to-coal',
          compact ? 'h-[220px] sm:h-[260px]' : 'h-[245px] sm:h-[360px]',
        )}
      >
        {/* 3D WebGL Canvas Host */}
        <div
          ref={hostRef}
          role="img"
          aria-label={`Interactive 3D anatomical exercise model for ${title ?? resolved.label}. Drag to orbit 360°, scroll to zoom.`}
          className={cn(
            'absolute inset-0 cursor-grab active:cursor-grabbing',
            mode !== '3d' && 'pointer-events-none invisible opacity-0',
          )}
        />

        {/* Instant Cycles Studio Thumbnail while GLB loads (or if WebGL unavailable) */}
        {mode === '3d' && (loading || webglFailed) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/80">
            <img
              src={previewThumb}
              alt={title ?? resolved.label}
              className="h-full w-full object-contain opacity-90"
            />
            {loading && !webglFailed && (
              <div className="absolute bottom-14 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-ink/90 px-3 py-1.5 font-mono text-[11px] text-white backdrop-blur-sm">
                <Loader2 className="size-3.5 animate-spin text-ember" />
                Loading 3D model...
              </div>
            )}
          </div>
        )}

        {/* Real Open-Source Human Exercise Video Player */}
        {mode === 'video' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            <video
              ref={videoRef}
              key={activeVideoUrl}
              src={activeVideoUrl}
              poster={previewThumb}
              autoPlay
              loop
              muted
              playsInline
              onTimeUpdate={(e) => {
                const v = e.currentTarget
                if (v.duration > 0) setScrubPct(Math.round((v.currentTime / v.duration) * 100))
              }}
              className="h-full w-full object-contain"
            />
          </div>
        )}

        {/* Top Floating Helper Badges */}
        <div className="pointer-events-none absolute top-2.5 right-3 left-3 flex items-center justify-between gap-2">
          {mode === '3d' ? (
            <span className="flex items-center gap-1.5 rounded-full border border-line/70 bg-ink/75 px-2.5 py-1 font-mono text-[10px] text-silver backdrop-blur-sm">
              <Rotate3D className="size-3 text-ember" />
              Drag 360° · Scroll zoom
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-full border border-lime/40 bg-ink/80 px-2.5 py-1 font-mono text-[10px] font-semibold text-lime backdrop-blur-sm">
              <Video className="size-3" />
              Real Human Demo · Looping
            </span>
          )}
          <span className="hidden rounded-full border border-line/60 bg-ink/75 px-2 py-0.5 font-mono text-[9.5px] text-mute backdrop-blur-sm sm:inline-block">
            {mode === '3d' ? 'OpenGym3D · MIT/CC0' : activeVideoCredit}
          </span>
        </div>

        {/* Bottom Unified Playback + Timeline Scrubber Bar (works for BOTH 3D & Video!) */}
        <div className="absolute right-3 bottom-3 left-3 flex items-center gap-2 rounded-xl border border-line/80 bg-ink/85 px-2.5 py-1.5 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-line-soft bg-coal px-2.5 font-mono text-[11px] font-semibold text-white hover:border-primary/60"
          >
            {playing ? <Pause className="size-3 text-ember" /> : <Play className="size-3 text-lime" />}
            {playing ? 'Pause' : 'Play'}
          </button>

          <VelocityScrubber
            min={0}
            max={100}
            value={scrubPct}
            ariaLabel="Scrub exercise repetition frame"
            formatBubble={(v) => `${v}%`}
            onChange={handleScrub}
          />

          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 0.5 : s === 0.5 ? 1.4 : 1))}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-line-soft bg-coal px-2 font-mono text-[11px] font-semibold text-silver hover:border-primary/60 hover:text-white"
            title="Cycle playback speed"
          >
            <Gauge className="size-3 text-amber" />
            {speed}×
          </button>
        </div>
      </div>

      {/* Coaching Info Strip */}
      {(title || cue || equipment) && (
        <div className="flex flex-col gap-1 border-t border-line-soft bg-coal/75 px-3 py-2.5 sm:px-3.5 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-sm font-semibold text-white">
              {lang === 'hi' && hindiTitle
                ? hindiTitle
                : lang === 'both' && hindiTitle
                  ? `${title || resolved.label || ANIMATION_LABELS[animation]} · ${hindiTitle}`
                  : title || resolved.label || ANIMATION_LABELS[animation]}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
              {muscleGroup && (
                <span className="rounded bg-primary/15 px-2 py-0.5 font-semibold text-ember">
                  {lang === 'hi' && muscleGroup in MUSCLE_GROUP_LABELS_HI
                    ? MUSCLE_GROUP_LABELS_HI[muscleGroup as MuscleGroup]
                    : muscleGroup}
                </span>
              )}
              {equipment && <span className="rounded bg-ink px-2 py-0.5 text-mute">{equipment}</span>}
            </div>
          </div>
          {(cue || hindiCue) && (
            <div className="flex flex-col gap-0.5 text-xs leading-relaxed text-silver">
              {(lang === 'en' || lang === 'both' || !hindiCue) && cue && (
                <p>Form Cue: {cue}</p>
              )}
              {(lang === 'hi' || lang === 'both') && hindiCue && (
                <p className="text-silver/95">सही तरीका: {hindiCue}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export interface Exercise3DModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  planTitle: string
  exercises: string[]
  initialExercise?: string
  lang?: MessageLang
}

/**
 * Full-workout interactive 3D + Real Video modal launched from any workout card or exercise line.
 */
export function Exercise3DModal({
  open,
  onOpenChange,
  planTitle,
  exercises,
  initialExercise,
  lang = 'en',
}: Exercise3DModalProps) {
  const safeList = exercises.length > 0 ? exercises : ['Barbell Back Squat — 4 × 8']
  const [picked, setPicked] = useState<{ key: string; value: string } | null>(null)
  const resetKey = `${open ? '1' : '0'}:${initialExercise ?? ''}`
  const fallbackSelected =
    initialExercise && safeList.includes(initialExercise) ? initialExercise : safeList[0]!
  const selected = picked && picked.key === resetKey && safeList.includes(picked.value) ? picked.value : fallbackSelected

  const detail = inferExerciseDetails(selected)

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      kicker={lang === 'hi' ? 'रियल वीडियो व 3D एनाटॉमी कोच' : 'Interactive 3D Anatomy & Video Coach'}
      title={planTitle}
      width="max-w-4xl"
      footer={
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          {lang === 'hi' ? 'बंद करें' : 'Close Exercise Guide'}
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.28fr)_minmax(0,0.92fr)]">
        {open && (
          <Exercise3DViewer
            modelId={detail.modelId}
            animation={detail.anim}
            videoUrl={detail.videoUrl}
            videoCredit={detail.videoCredit}
            title={detail.title}
            hindiTitle={detail.hindiName}
            muscleGroup={detail.muscleGroup}
            equipment={detail.equipment}
            cue={detail.cue}
            hindiCue={detail.hindiCue}
            lang={lang}
            fallbackImage={detail.thumbUrl}
          />
        )}

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold tracking-wider text-ember uppercase">
              {lang === 'hi' ? `प्लान की एक्सरसाइज़ (${safeList.length})` : `Exercises in Plan (${safeList.length})`}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-dim">
              <Eye className="size-3" /> Video + 3D
            </span>
          </div>
          <div className="flex max-h-[260px] flex-col gap-1.5 overflow-x-hidden overflow-y-auto pr-1 lg:max-h-[400px]">
            {safeList.map((ex, idx) => {
              const info = inferExerciseDetails(ex)
              const active = ex === selected
              return (
                <button
                  key={`${ex}-${idx}`}
                  type="button"
                  onClick={() => setPicked({ key: resetKey, value: ex })}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 text-left transition-colors',
                    active
                      ? 'border-primary bg-primary/15 text-white'
                      : 'border-line-soft bg-ink/70 text-silver hover:border-line hover:text-white',
                  )}
                >
                  <img
                    src={info.thumbUrl}
                    alt={info.title}
                    className="size-11 shrink-0 rounded-lg border border-line-soft bg-coal object-cover"
                    loading="lazy"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">
                      {lang === 'hi' ? info.hindiName : ex}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-mute">
                      <span>{lang === 'hi' ? MUSCLE_GROUP_LABELS_HI[info.muscleGroup] : info.muscleGroup}</span>
                      <span>·</span>
                      <span className="text-lime">Video + 3D</span>
                    </div>
                  </div>
                  <Dumbbell className={cn('size-4 shrink-0', active ? 'text-ember' : 'text-dim')} />
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
