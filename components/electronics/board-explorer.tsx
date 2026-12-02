'use client'

import { type ComponentType, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  Check,
  Cpu,
  FlaskConical,
  FlipVertical2,
  GripVertical,
  Layers,
  Lightbulb,
  MessageSquareText,
  Plug,
  RotateCw,
  ScanSearch,
  SkipForward,
  Usb,
  Wifi,
  Wrench,
  X,
  Zap,
} from 'lucide-react'

import { Esp32Board, UnoBoard } from '@/components/electronics/bench'
import { NumberedSection } from '@/components/electronics/page-sections'
import { ShortcutsButton, ShortcutsDialog } from '@/components/electronics/shortcuts-dialog'
import type { Board3DId } from '@/components/electronics/three/boards'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Hint } from '@/components/ui/tooltip'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type AssemblyState, createAssembly, drop, hint as hintPart, isDone, pick, placeOn, remaining, score, skip as skipPart } from '@/lib/electronics/assembly'
import { type SceneMove, sceneMove } from '@/lib/electronics/scene-keys'
import type { Locale } from '@/lib/i18n/config'
import type { ElectronicsText } from '@/lib/i18n/electronics'
import { cn } from '@/lib/utils'

/**
 * A board on a 3D workbench (components/electronics/three): environment
 * reflections, soft shadows, a cutting mat with tools around, callout cards
 * linked to the parts by dashed leaders, part picking with hover and focus,
 * views from four sides and flipping the board over, "take apart", and the
 * numbered sections under it: the parts, pinout and specifications, then the
 * quiz «Find the part» and «Assemble the board».
 */

type View = 'iso' | 'top' | 'bottom' | 'front'
type Tab = 'parts' | 'pinout' | 'specs'
type Info = { title: string; maker: string; tagline: string; level: string; parts: Record<string, [string, string]>; pinout: [string, string][]; specs: [string, string][] }
type Quiz = { order: string[]; i: number; right: number; missed: boolean; feedback: { kind: 'right' | 'wrong' | 'hint' | 'skip'; text: string } | null }

/** Parts that get a callout card around the stage, with their icons. */
const CALLOUTS: Record<Board3DId, [string, ComponentType<{ className?: string }>][]> = {
  uno: [
    ['digital', GripVertical],
    ['usb', Usb],
    ['mcu', Cpu],
    ['led', Lightbulb],
    ['power', Plug],
    ['analog', Activity],
  ],
  esp32: [
    ['gpio', GripVertical],
    ['module', Cpu],
    ['antenna', Wifi],
    ['usb', Usb],
    ['led', Lightbulb],
    ['regulator', Zap],
  ],
}
const CARD_W = 256
const CARD_H = 78
/** How close to its footprint a part must be let go to be soldered in, mm. */
const SNAP_MM = 6

/** The first sentence of a description, for a callout card. */
const firstSentence = (text: string) => {
  const m = /^(.+?[.!?])(\s|$)/.exec(text)
  return m ? m[1] : text
}
const fill = (text: string, params: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? ''))

interface Api {
  select: (id: string | null) => void
  view: (v: View) => void
  spin: (on: boolean) => void
  explode: (on: boolean) => void
  flip: (on: boolean) => void
  move: (m: SceneMove) => void
  /** Assembly mode: the state places the parts (tray, footprint, in hand); null leaves it. */
  assembly: (s: AssemblyState | null, outline: string | null) => void
  /** A short glow on a part that was just soldered in. */
  flash: (id: string) => void
}

type Slot = { id: string; x: number; y: number; side: 'left' | 'right' }

export function BoardExplorer({ board, t, lang }: { board: Board3DId; t: ElectronicsText; lang: Locale }) {
  const u = t.uno
  const a = t.assembly
  const info: Info = board === 'uno' ? t.uno : t.esp32
  const partIds = Object.keys(info.parts)
  const callouts = CALLOUTS[board].filter(([id]) => info.parts[id])
  const stage = useRef<HTMLElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const labelEls = useRef<Record<string, HTMLSpanElement | null>>({})
  const spotEls = useRef<Record<string, HTMLButtonElement | null>>({})
  const lineEls = useRef<Record<string, SVGPathElement | null>>({})
  const dotEls = useRef<Record<string, SVGCircleElement | null>>({})
  const slotsRef = useRef<Slot[]>([])
  const api = useRef<Api | null>(null)
  const onPickRef = useRef<(id: string) => void>(() => {})
  const onTrayRef = useRef<{ drop: (id: string, at: { x: number; z: number }) => void; pick: (id: string) => void }>({ drop: () => {}, pick: () => {} })
  const hoverRef = useRef<string | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'nogl'>('loading')
  const [selected, setSelected] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [showCallouts, setShowCallouts] = useState(true)
  const [slots, setSlots] = useState<Slot[]>([])
  const [spin, setSpin] = useState(false)
  const [exploded, setExploded] = useState(false)
  const [view, setViewState] = useState<View>('iso')
  const [tab, setTab] = useState<Tab>('parts')
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [build, setBuild] = useState<AssemblyState | null>(null)
  const [outline, setOutline] = useState<string | null>(null)
  const [keysOpen, setKeysOpen] = useState(false)
  const [touch, setTouch] = useState(false)
  const flipped = view === 'bottom'
  const practice = quiz !== null || build !== null
  const calloutsOn = showCallouts && slots.length > 0 && !practice && !flipped
  const calloutsRef = useRef(calloutsOn)
  calloutsRef.current = calloutsOn
  const assemblyIds = useMemo(() => partIds, [partIds.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Footprints are numbered in a fixed order that says nothing about which part goes where. */
  const spotNumber = (id: string) => assemblyIds.indexOf(id) + 1

  useEffect(() => setTouch(window.matchMedia('(pointer: coarse)').matches), [])

  const select = useCallback((id: string | null) => {
    setSelected(id)
    api.current?.select(id)
  }, [])

  onPickRef.current = (id: string) => {
    if (quiz && quiz.i < quiz.order.length) {
      const target = quiz.order[quiz.i]
      if (id === target) {
        api.current?.select(id)
        setQuiz({ ...quiz, i: quiz.i + 1, right: quiz.right + (quiz.missed ? 0 : 1), missed: false, feedback: { kind: 'right', text: u.quizRight } })
      } else setQuiz({ ...quiz, missed: true, feedback: { kind: 'wrong', text: u.quizWrong.replace('{name}', info.parts[id]?.[0] ?? id) } })
      return
    }
    if (build) return
    select(id)
    setTab('parts')
  }

  const applyBuild = (next: AssemblyState) => {
    setBuild(next)
    if (next.last?.kind === 'snap') api.current?.flash(next.last.id)
    // After a miss the right footprint shows as a hint outline (that part no longer scores anyway).
    setOutline(next.last?.kind === 'miss' || next.last?.kind === 'hint' ? next.last.id : null)
  }
  onTrayRef.current = {
    drop: (id, at) => build && applyBuild(drop(build, id, { x: 0, z: 0 }, at, SNAP_MM)),
    pick: (id) => build && setBuild(pick(build, build.picked === id ? null : id)),
  }

  useEffect(() => {
    let disposed = false
    let cleanup = () => {}
    void (async () => {
      const [THREE, { OrbitControls }, { RoundedBoxGeometry }, { RoomEnvironment }, { createKit }, { BUILDERS }, { buildWorkbench }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/controls/OrbitControls.js'),
        import('three/examples/jsm/geometries/RoundedBoxGeometry.js'),
        import('three/examples/jsm/environments/RoomEnvironment.js'),
        import('@/components/electronics/three/kit'),
        import('@/components/electronics/three/boards'),
        import('@/components/electronics/three/workbench'),
      ])
      const el = host.current
      if (disposed || !el) return
      let renderer: InstanceType<typeof THREE.WebGLRenderer>
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
      } catch {
        setState('nogl')
        return
      }
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.05
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFShadowMap
      el.appendChild(renderer.domElement)
      renderer.domElement.style.display = 'block'
      renderer.domElement.style.touchAction = 'none'
      // The scene takes keyboard focus for WASD / Q E / + −; Tab moves on as usual.
      renderer.domElement.tabIndex = 0
      renderer.domElement.setAttribute('role', 'img')
      renderer.domElement.setAttribute('aria-label', `${info.title}. ${t.keys.sceneHint}`)
      renderer.domElement.dataset.testid = 'board-3d-canvas'
      renderer.domElement.className = 'outline-none focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-(--focus)'

      const scene = new THREE.Scene()
      const pmrem = new THREE.PMREMGenerator(renderer)
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
      scene.environmentIntensity = 0.85
      const camera = new THREE.PerspectiveCamera(34, 1, 1, 2000)
      scene.add(new THREE.HemisphereLight(0xffffff, 0x3b4252, 0.55))
      const key = new THREE.DirectionalLight(0xffffff, 2.1)
      key.position.set(-40, 90, 50)
      key.castShadow = true
      key.shadow.mapSize.set(2048, 2048)
      for (const side of ['left', 'bottom'] as const) key.shadow.camera[side] = -130
      for (const side of ['right', 'top'] as const) key.shadow.camera[side] = 130
      key.shadow.bias = -0.0004
      key.shadow.radius = 4
      scene.add(key)
      const rim = new THREE.DirectionalLight(0xbfd8ff, 0.7)
      rim.position.set(50, 30, -60)
      scene.add(rim)

      const kit = createKit(THREE, RoundedBoxGeometry)
      const built = BUILDERS[board](THREE, kit)
      scene.add(built.root)
      const bench = buildWorkbench(THREE, theme, built.floor - 0.05, built.size)
      scene.add(bench.root)
      scene.background = new THREE.Color(bench.sky)

      // Each part gets its own materials so it can light up; LEDs are collected to glow.
      type Mat = InstanceType<typeof THREE.MeshStandardMaterial>
      const partMats = new Map<string, Mat[]>()
      const ledMats: { mat: Mat; color: number; part: string | null }[] = []
      built.root.traverse((o) => {
        const mesh = o as InstanceType<typeof THREE.Mesh>
        if (!mesh.isMesh) return
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : (mesh.material as Mat).clone()
        let p: InstanceType<typeof THREE.Object3D> | null = mesh
        while (p && !p.userData.part) p = p.parent
        const partId = (p?.userData.part as string | undefined) ?? null
        const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Mat[]
        if (mesh.userData.ledColor !== undefined) {
          ledMats.push({ mat: mats[0], color: mesh.userData.ledColor as number, part: partId })
          return
        }
        if (!partId) return
        const list = partMats.get(partId) ?? []
        for (const m of mats) if ('emissive' in m) list.push(m)
        partMats.set(partId, list)
      })
      for (const m of partMats.values()) for (const mat of m) mat.userData.base = { e: mat.emissive.getHex(), i: mat.emissiveIntensity }
      for (const g of built.parts.values()) g.userData.home = g.position.clone()
      const baseLift = built.baseLift ?? 0

      // Where each part is at home (world, the board unflipped), for the tray, the hint outline and the drop test.
      const homeBox = new Map<string, InstanceType<typeof THREE.Box3>>()
      for (const [id, g] of built.parts) homeBox.set(id, new THREE.Box3().setFromObject(g))
      const rootBox = new THREE.Box3().setFromObject(built.root)
      // Flipped over, the board lies on its components: lift it so its lowest point stays on the mat.
      const flipLift = rootBox.min.y + rootBox.max.y

      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = !reduce
      controls.dampingFactor = 0.08
      controls.minDistance = 20
      controls.maxDistance = 320
      controls.maxPolarAngle = Math.PI * 0.47
      controls.autoRotateSpeed = 1.1
      // A plain wheel scrolls the page; Ctrl/⌘ + wheel (and a pinch) zooms.
      const onWheel = (e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) e.stopPropagation()
      }
      el.addEventListener('wheel', onWheel, { capture: true })

      // The camera keeps the board in frame: distance from its bounding sphere and the field of view.
      const sphere = rootBox.getBoundingSphere(new THREE.Sphere())
      let spread = 1
      const fitDistance = () => {
        const v = THREE.MathUtils.degToRad(camera.fov)
        const h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect)
        // Room for the callout cards on the sides of a wide stage.
        const room = camera.aspect > 1.3 ? 1.45 : 0.95
        return (sphere.radius / Math.sin(Math.min(v, h) / 2)) * 0.82 * room * spread
      }
      const VIEWS: Record<View, [number, number, number]> = { ...built.views, bottom: built.views.top }
      let camGoal: InstanceType<typeof THREE.Vector3> | null = null
      const targetGoal = new THREE.Vector3()
      let explodeGoal = 0
      let explodeNow = 0
      let flipGoal = 0
      let flipNow = 0
      /** Where the camera looks when nothing is selected (the tray pulls it forward). */
      const rest = new THREE.Vector3()
      const setView = (v: View) => {
        camGoal = new THREE.Vector3(...VIEWS[v]).setLength(fitDistance()).add(rest)
        targetGoal.copy(rest).setY(explodeGoal * 7)
        if (reduce) {
          camera.position.copy(camGoal)
          controls.target.copy(targetGoal)
          camGoal = null
        }
      }
      const refit = () => {
        camGoal = camera.position.clone().sub(controls.target).setLength(fitDistance()).add(targetGoal)
        if (reduce) {
          camera.position.copy(camGoal)
          camGoal = null
        }
      }

      // The scene is drawn only when the picture can differ from the last one drawn:
      // the camera moved, parts rose or sank, an LED switched, a part lit up, the size changed.
      let dirty = true

      let selectedId: string | null = null
      let hoverId: string | null = null
      const flashes = new Map<string, number>()
      const paint = () => {
        dirty = true
        for (const [id, mats] of partMats) {
          const sel = id === selectedId
          const hov = id === hoverId && !sel
          const flash = flashes.get(id) ?? 0
          for (const m of mats) {
            const base = m.userData.base as { e: number; i: number }
            m.emissive.setHex(flash > 0 ? 0xffc531 : sel ? 0xffc400 : hov ? 0x4fb3ff : base.e)
            m.emissiveIntensity = flash > 0 ? 0.9 * flash : sel ? 0.42 : hov ? 0.22 : base.i
          }
        }
      }
      const focus = (id: string | null) => {
        selectedId = id
        paint()
        const anchor = id ? built.anchors.get(id) : null
        targetGoal.set(anchor ? anchor.x * 0.3 : rest.x, explodeGoal * 7, anchor ? anchor.z * 0.3 : rest.z)
      }

      // ── Assembly: the tray in front of the board, the hint outline, the part in hand ──
      let assembling: AssemblyState | null = null
      const trayAt = new Map<string, InstanceType<typeof THREE.Vector3>>()
      const goalAt = new Map<string, InstanceType<typeof THREE.Vector3>>()
      const outlineBox = new THREE.Box3Helper(new THREE.Box3(), 0xffc531)
      ;(outlineBox.material as InstanceType<typeof THREE.LineBasicMaterial>).depthTest = false
      outlineBox.renderOrder = 10
      outlineBox.visible = false
      scene.add(outlineBox)
      /**
       * Lays the parts out on a tray in rows: to the right of the board on a wide stage, in front of it on a
       * narrow (portrait) one, so the board stays in view. Returns the tray's middle (x, z).
       */
      const layoutTray = (order: string[], beside: boolean) => {
        trayAt.clear()
        const gap = 6
        const left = built.size.L / 2 + 16
        const maxRow = beside ? Math.max(80, built.size.L * 1.6) : Math.max(70, built.size.L * 1.15)
        const top = beside ? -built.size.W / 2 - 4 : built.size.W / 2 + 14
        let x = 0
        let z = top
        let rowDepth = 0
        let row: { id: string; w: number }[] = []
        let minX = Infinity
        let maxX = -Infinity
        const flush = () => {
          const width = row.reduce((n, r) => n + r.w, 0) + gap * Math.max(0, row.length - 1)
          let cx = beside ? left : -width / 2
          minX = Math.min(minX, cx)
          for (const r of row) {
            const box = homeBox.get(r.id)!
            const c = box.getCenter(new THREE.Vector3())
            // The offset that moves the part from home to its tray spot, resting on the mat.
            trayAt.set(r.id, new THREE.Vector3(cx + r.w / 2 - c.x, built.floor - box.min.y + 0.2, z + rowDepth / 2 - c.z))
            cx += r.w + gap
          }
          maxX = Math.max(maxX, cx - gap)
          z += rowDepth + gap
          row = []
          rowDepth = 0
          x = 0
        }
        for (const id of order) {
          const box = homeBox.get(id)
          if (!box) continue
          const size = box.getSize(new THREE.Vector3())
          if (row.length && x + size.x > maxRow) flush()
          row.push({ id, w: size.x })
          x += size.x + gap
          rowDepth = Math.max(rowDepth, size.z)
        }
        if (row.length) flush()
        return { x: (minX + maxX) / 2, z: (top + z - gap) / 2 }
      }
      const placeAll = () => {
        goalAt.clear()
        for (const [id, g] of built.parts) {
          const home = g.userData.home as InstanceType<typeof THREE.Vector3>
          const onTray = assembling && assembling.order.includes(id) && !assembling.placed.includes(id)
          goalAt.set(id, onTray ? trayAt.get(id)!.clone().add(home) : home.clone())
        }
        dirty = true
      }

      // Picking: hover follows the pointer, a click (not a drag) selects.
      const ray = new THREE.Raycaster()
      const ndc = new THREE.Vector2()
      const setRay = (cx: number, cy: number) => {
        const rect = renderer.domElement.getBoundingClientRect()
        ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1)
        ray.setFromCamera(ndc, camera)
      }
      const pickAt = (cx: number, cy: number): string | null => {
        setRay(cx, cy)
        const hit = ray.intersectObjects([...built.parts.values()], true)[0]
        let o: InstanceType<typeof THREE.Object3D> | null = hit?.object ?? null
        while (o && !o.userData.part) o = o.parent
        return (o?.userData.part as string | undefined) ?? null
      }
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
      const planePoint = (cx: number, cy: number, y: number) => {
        setRay(cx, cy)
        plane.constant = -y
        const p = new THREE.Vector3()
        return ray.ray.intersectPlane(plane, p) ? p : null
      }
      let down: { x: number; y: number } | null = null
      let dragging = false
      /** A part carried from the tray: which one and where the pointer holds it. */
      let carry: { id: string; grab: InstanceType<typeof THREE.Vector3>; y: number } | null = null
      const onDown = (e: PointerEvent) => {
        down = { x: e.clientX, y: e.clientY }
        dragging = false
        if (!assembling) return
        const id = pickAt(e.clientX, e.clientY)
        if (!id || !assembling.order.includes(id) || assembling.placed.includes(id)) return
        const g = built.parts.get(id)!
        const y = 6
        const p = planePoint(e.clientX, e.clientY, y)
        if (!p) return
        carry = { id, grab: p.clone().sub(g.position), y }
        controls.enabled = false
        renderer.domElement.setPointerCapture(e.pointerId)
      }
      const onMove = (e: PointerEvent) => {
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) dragging = true
        if (carry) {
          const p = carry && dragging ? planePoint(e.clientX, e.clientY, carry.y) : null
          if (p) {
            const g = built.parts.get(carry.id)!
            const home = g.userData.home as InstanceType<typeof THREE.Vector3>
            // In hand the part floats a little above the board.
            g.position.set(p.x - carry.grab.x, home.y + 5, p.z - carry.grab.z)
            goalAt.set(carry.id, g.position.clone())
            dirty = true
          }
          return
        }
        if (dragging || e.pointerType === 'touch') return
        const id = pickAt(e.clientX, e.clientY)
        if (id !== hoverId) {
          hoverId = id
          hoverRef.current = id
          setHovered(id)
          renderer.domElement.style.cursor = id ? (assembling ? 'grab' : 'pointer') : 'grab'
          paint()
        }
      }
      const onUp = (e: PointerEvent) => {
        const wasDrag = dragging || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5
        down = null
        dragging = false
        controls.enabled = true
        if (carry) {
          const c = carry
          carry = null
          const g = built.parts.get(c.id)!
          const home = g.userData.home as InstanceType<typeof THREE.Vector3>
          // The new state comes back through the effect, which moves the part (home, or back to the tray).
          if (wasDrag) onTrayRef.current.drop(c.id, { x: g.position.x - home.x, z: g.position.z - home.z })
          else onTrayRef.current.pick(c.id)
          return
        }
        if (wasDrag) return
        const id = pickAt(e.clientX, e.clientY)
        if (id) onPickRef.current(id)
      }
      const onLeave = () => {
        if (!hoverId) return
        hoverId = null
        hoverRef.current = null
        setHovered(null)
        paint()
      }
      renderer.domElement.addEventListener('pointerdown', onDown)
      renderer.domElement.addEventListener('pointermove', onMove)
      renderer.domElement.addEventListener('pointerup', onUp)
      renderer.domElement.addEventListener('pointerleave', onLeave)

      // ── Keyboard: W A S D move the view, Q / E turn it, + / − zoom ──
      const up = new THREE.Vector3(0, 1, 0)
      const move = (m: SceneMove) => {
        const offset = camera.position.clone().sub(controls.target)
        const dist = offset.length()
        camGoal = null
        if (m === 'zoomIn' || m === 'zoomOut') {
          offset.setLength(THREE.MathUtils.clamp(dist * (m === 'zoomIn' ? 0.86 : 1.16), controls.minDistance, controls.maxDistance))
          camera.position.copy(controls.target).add(offset)
        } else if (m === 'turnLeft' || m === 'turnRight') {
          offset.applyAxisAngle(up, (m === 'turnLeft' ? -1 : 1) * (Math.PI / 12))
          camera.position.copy(controls.target).add(offset)
        } else {
          const forward = new THREE.Vector3(-offset.x, 0, -offset.z)
          if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1)
          forward.normalize()
          const right = new THREE.Vector3().crossVectors(forward, up).normalize()
          const step = dist * 0.06
          const delta = m === 'forward' ? forward.multiplyScalar(step) : m === 'back' ? forward.multiplyScalar(-step) : m === 'right' ? right.multiplyScalar(step) : right.multiplyScalar(-step)
          // Do not lose the board: the view stays within reach of it.
          const reach = sphere.radius * 1.6
          const next = targetGoal.clone().add(delta)
          next.x = THREE.MathUtils.clamp(next.x, -reach, reach)
          next.z = THREE.MathUtils.clamp(next.z, -reach, reach + 40)
          delta.copy(next).sub(targetGoal)
          targetGoal.add(delta)
          controls.target.add(delta)
          camera.position.add(delta)
        }
        dirty = true
      }
      const onKey = (e: KeyboardEvent) => {
        const m = sceneMove(e)
        if (!m) return
        e.preventDefault()
        move(m)
      }
      renderer.domElement.addEventListener('keydown', onKey)

      const v = new THREE.Vector3()
      const anchorScreen = (id: string, w: number, h: number) => {
        const anchor = built.anchors.get(id)
        if (!anchor) return null
        // The anchor rises with its part when the board is taken apart, and turns with the board.
        v.copy(anchor)
        v.y += explodeNow * (built.lift.get(id) ?? 10)
        built.root.localToWorld(v)
        v.project(camera)
        return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, visible: v.z < 1 }
      }

      /** Callout cards sit in two columns beside the board, ordered by where their parts are. */
      const layoutCallouts = () => {
        const w = el.clientWidth
        const h = el.clientHeight
        if (w < 1080) {
          slotsRef.current = []
          setSlots([])
          return
        }
        built.root.updateMatrixWorld()
        const ids = CALLOUTS[board].map(([id]) => id)
        const placed = ids.map((id) => ({ id, p: anchorScreen(id, w, h) })).filter((x): x is { id: string; p: NonNullable<ReturnType<typeof anchorScreen>> } => Boolean(x.p))
        const left = placed.filter((x) => x.p.x < w / 2).sort((p, q) => p.p.y - q.p.y)
        const right = placed.filter((x) => x.p.x >= w / 2).sort((p, q) => p.p.y - q.p.y)
        // Keep the columns balanced.
        while (left.length > right.length + 1) right.push(left.pop()!)
        while (right.length > left.length + 1) left.push(right.shift()!)
        left.sort((p, q) => p.p.y - q.p.y)
        right.sort((p, q) => p.p.y - q.p.y)
        const column = (list: typeof placed, side: 'left' | 'right', top: number): Slot[] => {
          const bottom = h - 190
          const gap = list.length > 1 ? Math.max(CARD_H + 12, (bottom - top - CARD_H) / (list.length - 1)) : 0
          return list.map((x, i) => ({ id: x.id, side, x: side === 'left' ? 20 : w - CARD_W - 20, y: top + i * gap }))
        }
        const next = [...column(left, 'left', 290), ...column(right, 'right', 76)]
        slotsRef.current = next
        setSlots(next)
      }

      // The stage's size, kept here so the frame loop never asks the layout for it.
      let width = 0
      let height = 0
      const resize = () => {
        const w = el.clientWidth
        const h = el.clientHeight
        width = w
        height = h
        renderer.setSize(w, h, false)
        renderer.domElement.style.width = `${w}px`
        renderer.domElement.style.height = `${h}px`
        camera.aspect = w / Math.max(1, h)
        camera.updateProjectionMatrix()
        dirty = true
      }
      const ro = new ResizeObserver(() => {
        resize()
        layoutCallouts()
      })
      ro.observe(el)
      resize()
      camera.position.set(...built.views.iso).setLength(fitDistance())
      controls.update()
      const fogFar = fitDistance() * 3.2
      scene.fog = new THREE.Fog(bench.sky, fitDistance() * 1.3, fogFar)
      layoutCallouts()
      // On a narrow stage there is no room for cards: labels start hidden and the button shows them as pills.
      if (el.clientWidth < 1080) setShowCallouts(false)

      // Draw only while the view is on screen.
      let visible = true
      const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting))
      io.observe(el)

      const started = performance.now()
      // What the last drawn picture was made from.
      const drawnCamera = new THREE.Matrix4()
      const drawnProjection = new THREE.Matrix4()
      let drawnExplode = Number.NaN
      let drawnFlip = Number.NaN
      let drawnLeds = -1
      // What each label was last given, so unchanged labels are not restyled every frame.
      const shown = new WeakMap<HTMLElement, { transform: string; opacity: string }>()
      const setAttr = (node: Element, name: string, value: string) => {
        if (node.getAttribute(name) !== value) node.setAttribute(name, value)
      }
      const place = (node: HTMLElement | null | undefined, p: ReturnType<typeof anchorScreen>, dy: number) => {
        if (!node || !p) return
        const transform = `translate(-50%, -100%) translate(${p.x}px, ${p.y - dy}px)`
        const opacity = p.visible ? '' : '0'
        const last = shown.get(node)
        if (last && last.transform === transform && last.opacity === opacity) return
        node.style.transform = transform
        node.style.opacity = opacity
        shown.set(node, { transform, opacity })
      }
      let frameId = 0
      let lastTime = 0
      const loop = () => {
        frameId = requestAnimationFrame(loop)
        if (!visible) return
        const time = (performance.now() - started) / 1000
        const dt = Math.min(0.1, time - lastTime)
        lastTime = time
        if (camGoal) {
          camera.position.lerp(camGoal, 0.1)
          if (camera.position.distanceTo(camGoal) < 0.3) camGoal = null
        }
        controls.target.lerp(targetGoal, reduce ? 1 : 0.08)
        explodeNow += (explodeGoal - explodeNow) * (reduce ? 1 : 0.1)
        if (Math.abs(explodeGoal - explodeNow) < 1e-4) explodeNow = explodeGoal
        flipNow += (flipGoal - flipNow) * (reduce ? 1 : 0.09)
        if (Math.abs(flipGoal - flipNow) < 1e-4) flipNow = flipGoal
        // Turning over, the board rises in an arc so it does not cut through the mat.
        built.root.rotation.x = Math.PI * flipNow
        built.root.position.y = explodeNow * baseLift + flipNow * flipLift + Math.sin(Math.PI * flipNow) * 18
        for (const [id, g] of built.parts) {
          const home = g.userData.home as InstanceType<typeof THREE.Vector3>
          const goal = goalAt.get(id)
          if (goal) {
            // Assembly moves the parts between the tray and the board; after it they glide home and explode works again.
            if (carry?.id !== id) {
              g.position.lerp(goal, reduce ? 1 : 0.2)
              if (g.position.distanceTo(goal) < 0.05) {
                g.position.copy(goal)
                if (!assembling) goalAt.delete(id)
              } else dirty = true
            }
          } else g.position.y = home.y + explodeNow * (built.lift.get(id) ?? 10)
        }
        if (flashes.size) {
          for (const [id, f] of flashes) {
            const next = f - dt * 1.6
            if (next <= 0) flashes.delete(id)
            else flashes.set(id, next)
          }
          paint()
        }
        // The board is powered: the power LED is on, the built-in LED blinks like Blink.
        let leds = 0
        ledMats.forEach((l, i) => {
          const blink = l.part && built.blink.includes(l.part)
          const on = blink ? Math.sin(time * Math.PI) > 0 : l.part === 'on' || l.part === 'pwr'
          l.mat.emissive.setHex(l.color)
          l.mat.emissiveIntensity = on ? 2.4 : 0.05
          if (on) leds += 2 ** i
        })
        controls.update()
        camera.updateMatrixWorld()
        if (
          dirty ||
          leds !== drawnLeds ||
          explodeNow !== drawnExplode ||
          flipNow !== drawnFlip ||
          !camera.matrixWorld.equals(drawnCamera) ||
          !camera.projectionMatrix.equals(drawnProjection)
        ) {
          renderer.render(scene, camera)
          dirty = false
          drawnLeds = leds
          drawnExplode = explodeNow
          drawnFlip = flipNow
          drawnCamera.copy(camera.matrixWorld)
          drawnProjection.copy(camera.projectionMatrix)
        }
        const w = width
        const h = height
        for (const id of partIds) {
          place(labelEls.current[id], anchorScreen(id, w, h), 6)
        }
        // Numbered footprints: parts close together would stack their badges, so each one that
        // overlaps an earlier badge is nudged down until it is free to tap (24 px badges, 4 px apart).
        if (assembling) {
          const taken: { x: number; y: number }[] = []
          for (const id of partIds) {
            const node = spotEls.current[id]
            const p = node && anchorScreen(id, w, h)
            if (!node || !p) continue
            for (let tries = 0; tries < 6 && taken.some((q) => Math.abs(q.x - p.x) < 28 && Math.abs(q.y - p.y) < 28); tries++) p.y += 28
            taken.push({ x: p.x, y: p.y })
            place(node, p, -12)
          }
        }
        // Leaders from the callout cards to their parts, with an elbow near the card.
        if (calloutsRef.current)
          for (const s of slotsRef.current) {
            const line = lineEls.current[s.id]
            const dot = dotEls.current[s.id]
            const p = anchorScreen(s.id, w, h)
            if (!line || !dot || !p) continue
            const sx = s.side === 'left' ? s.x + CARD_W : s.x
            const sy = s.y + CARD_H / 2
            const ex = s.side === 'left' ? sx + 28 : sx - 28
            setAttr(line, 'd', `M${sx} ${sy} H${ex} L${p.x} ${p.y}`)
            setAttr(dot, 'cx', String(p.x))
            setAttr(dot, 'cy', String(p.y))
          }
      }
      loop()

      api.current = {
        select: focus,
        view: setView,
        spin: (on) => {
          controls.autoRotate = on
        },
        explode: (on) => {
          if (explodeGoal === (on ? 1 : 0)) return
          explodeGoal = on ? 1 : 0
          // Taken apart, the parts rise: step back to keep them in frame.
          spread = on ? 1.45 : 1
          targetGoal.y = on ? 7 : 0
          refit()
        },
        flip: (on) => {
          flipGoal = on ? 1 : 0
          dirty = true
        },
        move,
        assembly: (s, outlineId) => {
          const starting = s && !assembling
          const leaving = !s && assembling
          assembling = s
          if (starting) {
            const beside = camera.aspect >= 1.2
            const tray = layoutTray(s.order, beside)
            // Look down at the board and the tray, a little from the front: footprints are easy to tell apart.
            // The panel at the bottom of the stage covers part of it: aim nearer, so the board shows higher up.
            rest.set(tray.x / 2, 0, tray.z / 2 + built.size.W * (beside ? 0.5 : 0.45))
            spread = beside ? 1.3 : 1.9
            targetGoal.copy(rest)
            camGoal = new THREE.Vector3(-0.2, 1, 0.62).setLength(fitDistance()).add(rest)
            if (reduce) {
              camera.position.copy(camGoal)
              controls.target.copy(targetGoal)
              camGoal = null
            }
          }
          if (leaving) {
            rest.set(0, 0, 0)
            spread = 1
            targetGoal.set(0, 0, 0)
            refit()
          }
          placeAll()
          const box = outlineId ? homeBox.get(outlineId) : null
          outlineBox.visible = Boolean(box && s)
          if (box) outlineBox.box.copy(box).expandByScalar(0.8)
          dirty = true
        },
        flash: (id) => {
          flashes.set(id, reduce ? 0.5 : 1)
          paint()
        },
      }
      setState('ready')

      cleanup = () => {
        cancelAnimationFrame(frameId)
        ro.disconnect()
        io.disconnect()
        el.removeEventListener('wheel', onWheel, { capture: true })
        renderer.domElement.removeEventListener('pointerdown', onDown)
        renderer.domElement.removeEventListener('pointermove', onMove)
        renderer.domElement.removeEventListener('pointerup', onUp)
        renderer.domElement.removeEventListener('pointerleave', onLeave)
        renderer.domElement.removeEventListener('keydown', onKey)
        controls.dispose()
        scene.traverse((o) => {
          const mesh = o as InstanceType<typeof THREE.Mesh>
          if (!mesh.isMesh && !(o as InstanceType<typeof THREE.LineSegments>).isLineSegments) return
          mesh.geometry.dispose()
          for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
            ;(m as Mat).map?.dispose()
            m.dispose()
          }
        })
        scene.environment?.dispose()
        pmrem.dispose()
        renderer.dispose()
        renderer.domElement.remove()
        api.current = null
      }
    })()
    return () => {
      disposed = true
      cleanup()
    }
    // partIds, the texts and the handlers depend only on the board (and the language, which reloads the page).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board])

  useEffect(() => api.current?.spin(spin), [spin, state])
  useEffect(() => api.current?.explode(exploded), [exploded, state])
  useEffect(() => api.current?.flip(flipped), [flipped, state])
  useEffect(() => api.current?.assembly(build, outline), [build, outline, state])

  const showStage = () => stage.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })

  const chooseView = (next: View) => {
    setViewState(next)
    api.current?.view(next)
  }

  const startQuiz = () => {
    const order = [...partIds].sort(() => Math.random() - 0.5).slice(0, 6)
    select(null)
    setExploded(false)
    setBuild(null)
    setOutline(null)
    if (flipped) chooseView('iso')
    setQuiz({ order, i: 0, right: 0, missed: false, feedback: null })
    showStage()
  }
  const quizHint = () => {
    if (!quiz || quiz.i >= quiz.order.length) return
    api.current?.select(quiz.order[quiz.i])
    setQuiz({ ...quiz, missed: true, feedback: { kind: 'hint', text: u.quizHinted } })
  }
  const quizSkip = () => {
    if (!quiz || quiz.i >= quiz.order.length) return
    const id = quiz.order[quiz.i]
    api.current?.select(id)
    setQuiz({ ...quiz, i: quiz.i + 1, missed: false, feedback: { kind: 'skip', text: fill(u.quizSkipped, { name: info.parts[id][0] }) } })
  }

  const startBuild = () => {
    select(null)
    setQuiz(null)
    setExploded(false)
    setSpin(false)
    if (flipped) chooseView('iso')
    setOutline(null)
    setBuild(createAssembly(assemblyIds, Math.floor(Math.random() * 1e6) + 1))
    showStage()
  }
  const stopPractice = () => {
    setQuiz(null)
    setBuild(null)
    setOutline(null)
    select(null)
  }

  const quizOver = quiz && quiz.i >= quiz.order.length
  const buildOver = build && isDone(build)
  const buildMessage = (() => {
    if (!build) return null
    if (buildOver) return { kind: 'done', text: fill(a.done, { right: score(build), total: build.order.length }) }
    const last = build.last
    const name = (id: string) => info.parts[id]?.[0] ?? id
    if (build.picked) return { kind: 'picked', text: fill(a.picked, { name: name(build.picked) }) }
    if (!last) return { kind: 'start', text: a.instruction }
    return { kind: last.kind, text: fill(a[last.kind === 'snap' ? 'snap' : last.kind === 'miss' ? 'miss' : last.kind === 'hint' ? 'hinted' : 'skipped'], { name: name(last.id) }) }
  })()
  const glass = 'rounded-(--radius-lg) border border-white/60 bg-white/72 text-[#1b1f2a] shadow-[0_10px_30px_rgba(20,30,50,0.18)] backdrop-blur-md dark:border-white/10 dark:bg-[#151a24]/72 dark:text-white'
  const hud = 'rounded-(--radius-md) border-(length:--stroke-thin) border-outline bg-card text-card-foreground shadow-(--shadow-hard-sm)'
  const boards: { id: Board3DId; name: string }[] = [
    { id: 'uno', name: 'Arduino Uno R3' },
    { id: 'esp32', name: 'ESP32 DevKit V1' },
  ]
  const s = t.page.sections

  return (
    <>
      <section
        id="board"
        ref={stage}
        className="relative h-[min(82vh,780px)] min-h-[560px] scroll-mt-16 overflow-hidden rounded-(--radius-xl) border-(length:--stroke) border-outline bg-[#dde4ec] shadow-(--shadow-hard) dark:bg-[#1a1f2b]"
        aria-labelledby="board-title"
        data-section="board"
      >
        <div ref={host} className="absolute inset-0" data-testid="board-3d" data-view={view} data-mode={build ? 'assembly' : quiz ? 'quiz' : 'explore'} />
        {state === 'loading' && (
          <div className="absolute inset-0 grid place-items-center p-6" role="status">
            <div className="grid w-[min(420px,80%)] justify-items-center gap-3">
              <Skeleton className="h-40 w-full rounded-(--radius-lg) border-(length:--stroke-thin) border-outline" />
              <div className="flex w-full gap-2">
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="h-3 flex-[2]" />
                <Skeleton className="h-3 flex-1" />
              </div>
              <p className="m-0 rounded-(--radius-pill) border-(length:--stroke-thin) border-outline bg-card px-4 py-1.5 text-sm font-bold text-foreground">{u.loading}</p>
              <p className="sr-only">{u.loadingAlt}</p>
            </div>
          </div>
        )}
        {state === 'nogl' && <p className="absolute inset-0 m-0 grid place-items-center p-6 text-center text-muted-foreground">{u.noWebgl}</p>}

        {/* Leaders and callout cards */}
        {state === 'ready' && calloutsOn && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
            {slots.map((sl) => (
              <g key={sl.id}>
                <path
                  ref={(n) => {
                    lineEls.current[sl.id] = n
                  }}
                  fill="none"
                  stroke={selected === sl.id ? '#e8a400' : '#e8710a'}
                  strokeWidth={1.8}
                  strokeDasharray="5 5"
                />
                <circle
                  ref={(n) => {
                    dotEls.current[sl.id] = n
                  }}
                  r={5}
                  fill={selected === sl.id ? '#ffc531' : '#e8710a'}
                  stroke="#fff"
                  strokeWidth={2}
                />
              </g>
            ))}
          </svg>
        )}
        {state === 'ready' &&
          calloutsOn &&
          slots.map((sl) => {
            const Icon = callouts.find(([id]) => id === sl.id)?.[1] ?? Cpu
            const [name, text] = info.parts[sl.id]
            return (
              <button
                key={sl.id}
                type="button"
                onClick={() => {
                  select(selected === sl.id ? null : sl.id)
                  setTab('parts')
                }}
                onPointerEnter={() => setHovered(sl.id)}
                onPointerLeave={() => setHovered(hoverRef.current)}
                className={cn(
                  glass,
                  'absolute flex cursor-pointer items-start gap-2.5 p-3 text-left transition-[transform,box-shadow] hover:-translate-y-0.5 motion-reduce:transition-none',
                  selected === sl.id && 'ring-2 ring-[#ffc531]',
                )}
                style={{ left: sl.x, top: sl.y, width: CARD_W, height: CARD_H }}
                data-callout={sl.id}
              >
                <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <span className="grid min-w-0 gap-0.5">
                  <span className="truncate text-[12.5px] font-extrabold tracking-wide uppercase">{name}</span>
                  <span className="line-clamp-2 text-xs leading-snug opacity-75">{firstSentence(text)}</span>
                </span>
              </button>
            )
          })}

        {/* Pill labels: hover and selection, or every part when callouts are off */}
        {state === 'ready' &&
          partIds.map((id) => {
            const show = !build && (selected === id || hovered === id || (!calloutsOn && showCallouts && !quiz && !flipped))
            return (
              <span
                key={id}
                ref={(node) => {
                  labelEls.current[id] = node
                }}
                className={cn(
                  'pointer-events-none absolute top-0 left-0 rounded-(--radius-pill) px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap shadow-md ring-1 ring-black/10 transition-opacity duration-150',
                  selected === id ? 'bg-primary text-primary-foreground' : 'bg-white/95 text-[#1b1f2a]',
                  !show && 'invisible',
                )}
              >
                {info.parts[id][0]}
              </span>
            )
          })}

        {/* Title card */}
        <div className={cn(glass, 'absolute top-4 left-4 grid max-w-[min(360px,calc(100%-2rem))] gap-2 p-4 sm:p-5', practice && 'max-sm:hidden')}>
          <div className="flex items-center justify-between gap-3 font-mono text-[11px] font-bold tracking-[0.14em] uppercase opacity-70">
            <span>{info.maker}</span>
            <span>
              {boards.findIndex((b) => b.id === board) + 1} / {boards.length}
            </span>
          </div>
          <h1 id="board-title" className={cn('m-0 leading-tight', practice ? 'text-xl' : 'text-2xl sm:text-3xl')}>
            {info.title}
          </h1>
          <p className={cn('m-0 text-sm opacity-80', practice && 'hidden')}>{info.tagline}</p>
          <div className={cn('flex flex-wrap items-center gap-2 pt-1', practice && 'hidden')}>
            <Link className={buttonVariants({ size: 'sm', variant: 'primary' })} href={`/${lang}/electronics/lab${board === 'esp32' ? '?board=esp32' : ''}`}>
              <FlaskConical aria-hidden="true" />
              {t.hub.openLab}
            </Link>
            <span className="rounded-(--radius-pill) border border-current/20 px-2.5 py-1 text-xs font-bold opacity-80">{info.level}</span>
          </div>
        </div>

        {/* Views: four sides and flipping the board over */}
        {state === 'ready' && !build && (
          <div role="group" aria-label={u.viewsLabel} className={cn(glass, 'absolute top-4 right-4 hidden gap-1 rounded-(--radius-pill) p-1 sm:flex')}>
            {(['iso', 'top', 'bottom', 'front'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => chooseView(v)}
                aria-pressed={view === v}
                className={cn(
                  'cursor-pointer rounded-(--radius-pill) px-3 py-1.5 text-xs font-extrabold transition-colors',
                  view === v ? 'bg-[#0f7d87] text-white' : 'hover:bg-black/5 dark:hover:bg-white/10',
                )}
                data-view={v}
              >
                {u.views[v]}
              </button>
            ))}
          </div>
        )}

        {/* Toolbar and the board strip */}
        <div className="absolute inset-x-3 bottom-3 grid justify-items-center gap-2">
          {/* The quiz or the assembly in progress */}
          {state !== 'loading' && practice && (
            <div className={cn(hud, 'grid w-full max-w-2xl gap-2.5 p-3 sm:p-4')} data-testid="practice-hud">
              {quiz && (
                <>
                  {quizOver ? (
                    <p className="m-0 flex items-center gap-2 text-lg font-extrabold">
                      <Check className="size-6 text-success" aria-hidden="true" />
                      {u.quizDone.replace('{right}', String(quiz.right)).replace('{total}', String(quiz.order.length))}
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <div className="h-full rounded-full bg-success transition-[width] motion-reduce:transition-none" style={{ width: `${(quiz.i / quiz.order.length) * 100}%` }} />
                        </div>
                        <span className="font-mono text-sm font-bold tabular-nums">
                          {quiz.i + 1} / {quiz.order.length}
                        </span>
                      </div>
                      <p className="m-0 text-lg font-extrabold sm:text-xl" aria-live="polite">{u.quizFind.replace('{name}', info.parts[quiz.order[quiz.i]][0])}</p>
                    </>
                  )}
                  {quiz.feedback && (
                    <p role="status" className={cn('m-0 text-sm font-bold', quiz.feedback.kind === 'right' ? 'text-success' : quiz.feedback.kind === 'wrong' ? 'text-destructive' : 'text-muted-foreground')}>{quiz.feedback.text}</p>
                  )}
                  {state === 'nogl' && !quizOver && (
                    <ul className="m-0 grid max-h-32 list-none grid-cols-2 gap-1.5 overflow-y-auto p-0">
                      {partIds.map((id) => (
                        <li key={id}>
                          <button type="button" className="w-full cursor-pointer rounded-(--radius-sm) border border-border bg-card px-2 py-1.5 text-left text-sm" onClick={() => onPickRef.current(id)}>
                            {info.parts[id][0]}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {quizOver ? (
                      <Button size="sm" onClick={startQuiz}>
                        {u.quizAgain}
                      </Button>
                    ) : (
                      <>
                        <Button size="sm" variant="ghost" onClick={quizHint}>
                          <Lightbulb aria-hidden="true" />
                          {u.quizHint}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={quizSkip}>
                          <SkipForward aria-hidden="true" />
                          {u.quizSkip}
                        </Button>
                      </>
                    )}
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={stopPractice}>
                      <X aria-hidden="true" />
                      {t.keys.close}
                    </Button>
                  </div>
                </>
              )}
              {build && buildMessage && (
                <>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <div className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-success transition-[width] motion-reduce:transition-none" style={{ width: `${(build.placed.length / build.order.length) * 100}%` }} />
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums" data-testid="assembly-progress">
                      {fill(a.progress, { placed: build.placed.length, total: build.order.length })}
                    </span>
                    <div className="flex gap-1">
                      {buildOver ? (
                        <Button size="sm" onClick={startBuild}>
                          <Wrench aria-hidden="true" />
                          {a.again}
                        </Button>
                      ) : (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => applyBuild(hintPart(build, build.picked ?? remaining(build)[0]))}>
                            <Lightbulb aria-hidden="true" />
                            {a.hint}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => applyBuild(skipPart(build, build.picked ?? remaining(build)[0]))}>
                            <SkipForward aria-hidden="true" />
                            {a.skip}
                          </Button>
                        </>
                      )}
                      <Hint label={a.exit}>
                        <Button size="icon-sm" variant="ghost" onClick={stopPractice} aria-label={a.exit} data-testid="assembly-exit">
                          <X aria-hidden="true" />
                        </Button>
                      </Hint>
                    </div>
                  </div>
                  <p
                    className={cn(
                      'm-0 flex items-start gap-2 font-bold',
                      buildMessage.kind === 'done' ? 'text-lg text-success' : buildMessage.kind === 'snap' ? 'text-success' : buildMessage.kind === 'miss' ? 'text-destructive' : '',
                    )}
                    role="status"
                    data-testid="assembly-message"
                    data-kind={buildMessage.kind}
                  >
                    {buildMessage.kind === 'done' && <Check className="size-6 shrink-0" aria-hidden="true" />}
                    {buildMessage.text}
                  </p>
                  {!buildOver && (
                    <div role="group" aria-label={a.tray} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                      {remaining(build).map((id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setBuild(pick(build, build.picked === id ? null : id))}
                          aria-pressed={build.picked === id}
                          className={cn(
                            'inline-flex min-h-8 shrink-0 cursor-pointer items-center rounded-(--radius-pill) border-(length:--stroke-thin) border-outline px-3 text-xs font-bold whitespace-nowrap transition-colors',
                            build.picked === id ? 'bg-primary text-primary-foreground shadow-(--shadow-press)' : 'bg-card hover:bg-surface-2',
                          )}
                          data-tray={id}
                        >
                          {info.parts[id][0]}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}


          {state === 'ready' && (
            <div className={cn(glass, 'flex max-w-full flex-wrap items-center justify-center gap-1 rounded-(--radius-pill) p-1.5')}>
              {[
                { on: spin, label: u.rotate, icon: RotateCw, act: () => setSpin((x) => !x), id: 'spin', hidden: Boolean(build) },
                { on: showCallouts, label: u.callouts, icon: MessageSquareText, act: () => setShowCallouts((x) => !x), id: 'callouts', hidden: practice },
                { on: flipped, label: u.flip, icon: FlipVertical2, act: () => chooseView(flipped ? 'iso' : 'bottom'), id: 'flip', hidden: Boolean(build) },
                { on: Boolean(quiz), label: u.findPart, icon: ScanSearch, act: startQuiz, id: 'quiz', hidden: false },
                { on: Boolean(build), label: a.title, icon: Wrench, act: startBuild, id: 'assemble', hidden: false },
                { on: exploded, label: exploded ? u.assemble : u.explode, icon: Layers, act: () => setExploded((x) => !x), id: 'explode', hidden: practice },
              ]
                .filter((b) => !b.hidden)
                .map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={b.act}
                    aria-pressed={b.on}
                    data-testid={b.id}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-(--radius-pill) px-3 py-2 text-sm font-extrabold transition-colors',
                      b.on ? 'bg-[#0f7d87] text-white' : 'hover:bg-black/5 dark:hover:bg-white/10',
                    )}
                  >
                    <b.icon className="size-4" aria-hidden="true" />
                    <span className={cn(b.id === 'spin' || b.id === 'callouts' || b.id === 'flip' ? 'max-sm:sr-only' : undefined)}>{b.label}</span>
                  </button>
                ))}
            </div>
          )}
          {!practice && (
            <nav aria-label={u.boardsNav} className={cn(glass, 'flex max-w-full gap-2 overflow-x-auto p-2 max-sm:hidden')}>
              {boards.map((b) => (
                <Link
                  key={b.id}
                  href={`/${lang}/electronics/${b.id}`}
                  aria-current={b.id === board ? 'page' : undefined}
                  className={cn(
                    'grid w-36 shrink-0 justify-items-center gap-1 rounded-(--radius-md) px-2 pt-2 pb-1.5 text-xs font-extrabold transition-colors',
                    b.id === board ? 'bg-white shadow-sm dark:bg-white/15' : 'opacity-75 hover:bg-white/60 hover:opacity-100 dark:hover:bg-white/10',
                  )}
                >
                  <svg viewBox={b.id === 'uno' ? '2 34 306 242' : '16 96 268 148'} className="h-11 w-24" aria-hidden="true">
                    {b.id === 'uno' ? <UnoBoard builtin={1} tx={false} on /> : <Esp32Board builtin={1} tx={false} on />}
                  </svg>
                  {b.name}
                  {b.id === board && <span className="h-0.5 w-6 rounded-full bg-[#0f7d87]" />}
                </Link>
              ))}
            </nav>
          )}
        </div>
        {/* Assembly: numbered footprints on the board, for a tap or the keyboard. After the panel in the DOM,
            so Tab goes from the picked part on the tray to the places. */}
        {state === 'ready' &&
          build &&
          !buildOver &&
          remaining(build).map((id) => (
            <button
              key={id}
              type="button"
              ref={(node) => {
                spotEls.current[id] = node
              }}
              onClick={() => {
                if (build.picked) applyBuild(placeOn(build, build.picked, id))
              }}
              disabled={!build.picked}
              aria-label={fill(a.spot, { n: spotNumber(id) })}
              className={cn(
                'absolute top-0 left-0 grid size-6 place-items-center rounded-full border-(length:--stroke-thin) border-outline font-mono text-[11px] font-bold shadow-(--shadow-press) transition-colors',
                build.picked ? 'cursor-pointer bg-(--yellow) text-(--on-yellow) hover:bg-card' : 'cursor-default bg-card text-foreground',
                outline === id && 'ring-3 ring-(--yellow)',
              )}
              data-spot={id}
            >
              {spotNumber(id)}
            </button>
          ))}

      </section>

      {/* What this board is about, how to move around, and the shortcuts */}
      <div className="-mt-1 flex flex-wrap items-start justify-between gap-2 text-sm text-muted-foreground">
        <div className="grid max-w-3xl gap-1">
          <p className="m-0">{board === 'uno' ? t.uno.lead : t.esp32.lead}</p>
          <p className="m-0 font-bold" data-testid="scene-hint">
            {touch ? t.keys.touchHint : t.keys.sceneHint}
          </p>
        </div>
        <ShortcutsButton t={t} onClick={() => setKeysOpen(true)} />
      </div>
      <ShortcutsDialog t={t} open={keysOpen} onOpenChange={setKeysOpen} groups={['scene', 'other']} />

      <NumberedSection id="inside" n={2} title={s.parts} lead={t.page.leads.parts}>
        <Card className="gap-4 p-4 sm:p-6">
          <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
            <TabsList aria-label={info.title}>
              {(['parts', 'pinout', 'specs'] as const).map((id) => (
                <TabsTrigger key={id} value={id}>
                  {u.tabs[id]}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="parts" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              {selected ? (
                <div className="h-fit rounded-(--radius-md) border-(length:--stroke-thin) border-outline bg-(--ok-bg) p-4" aria-live="polite">
                  <h3 className="m-0 text-xl">{info.parts[selected][0]}</h3>
                  <p className="m-0 mt-1.5 text-muted-foreground">{info.parts[selected][1]}</p>
                </div>
              ) : (
                <p className="m-0 text-muted-foreground">{u.pickHint}</p>
              )}
              <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0 sm:grid-cols-2">
                {partIds.map((id) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => select(selected === id ? null : id)}
                      onPointerEnter={() => setHovered(id)}
                      onPointerLeave={() => setHovered(hoverRef.current)}
                      aria-pressed={selected === id}
                      className={cn(
                        'w-full cursor-pointer rounded-(--radius-sm) border-(length:--stroke-thin) px-3 py-2 text-left text-sm font-bold transition-colors',
                        selected === id ? 'border-outline bg-primary text-primary-foreground' : 'border-border bg-card hover:border-outline hover:bg-surface-2',
                      )}
                    >
                      {info.parts[id][0]}
                    </button>
                  </li>
                ))}
              </ul>
            </TabsContent>

            <TabsContent value="pinout">
              <dl className="m-0 grid gap-3 md:grid-cols-2">
                {info.pinout.map(([pins, text]) => (
                  <div key={pins} className="grid gap-0.5 border-l-4 border-primary pl-3">
                    <dt className="font-mono font-extrabold">{pins}</dt>
                    <dd className="m-0 text-sm text-muted-foreground">{text}</dd>
                  </div>
                ))}
              </dl>
            </TabsContent>

            <TabsContent value="specs">
              <table className="w-full max-w-3xl border-collapse text-sm">
                <tbody>
                  {info.specs.map(([k, val]) => (
                    <tr key={k} className="border-b border-border last:border-0">
                      <th scope="row" className="py-2 pr-3 text-left font-bold text-muted-foreground">
                        {k}
                      </th>
                      <td className="py-2 font-bold">{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TabsContent>
          </Tabs>
        </Card>
      </NumberedSection>

      <NumberedSection id="practice" n={3} title={s.practice} lead={t.page.leads.practice}>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="content-start gap-3 p-4 sm:p-6">
            <h3 className="m-0 flex items-center gap-2 text-xl">
              <ScanSearch className="size-6" aria-hidden="true" />
              {u.findPart}
            </h3>
            <p className="m-0 text-muted-foreground">{t.page.quizCard}</p>
            <Button className="w-fit" variant={quiz ? 'secondary' : 'primary'} onClick={startQuiz} data-testid="start-quiz">
              <ScanSearch aria-hidden="true" />
              {quiz ? u.quizAgain : u.quizStart}
            </Button>
          </Card>
          <Card className="content-start gap-3 p-4 sm:p-6">
            <h3 className="m-0 flex items-center gap-2 text-xl">
              <Wrench className="size-6" aria-hidden="true" />
              {a.title}
            </h3>
            <p className="m-0 text-muted-foreground">{a.lead}</p>
            {state === 'nogl' ? (
              <p className="m-0 text-sm font-bold text-muted-foreground">{a.noWebgl}</p>
            ) : (
              <Button className="w-fit" variant={build ? 'secondary' : 'primary'} onClick={startBuild} disabled={state !== 'ready'} data-testid="start-assembly">
                <Wrench aria-hidden="true" />
                {build ? a.again : a.start}
              </Button>
            )}
          </Card>
        </div>
      </NumberedSection>
    </>
  )
}
