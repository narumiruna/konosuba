import { Vector2 } from "three"
import type { Orbit } from "./game"

export function get<E extends HTMLElement = HTMLElement>(id: string) {
  const element = document.querySelector<E>(id)
  if (!element) throw new Error(`Missing ${id}`)
  return element
}

export function controls(
  orbit: Orbit,
  select: (x: number, y: number) => boolean,
  launch: () => void,
  reset: () => void,
) {
  const canvas = get("#stage")
  const stick = get("#stick")
  const thumb = get("#stick div")
  const target = get("#target")
  const guide = get<HTMLDialogElement>("#guide")
  const keys = new Set<string>()
  const key = (code: string) => Number(keys.has(code))
  const steering = new Vector2()
  const fingers = new Map<number, Vector2>()
  let pivot = new Vector2()
  let mode: "tap" | "aim" | "orbit" = "tap"
  let joystick: number | undefined
  let mouse: Vector2 | undefined
  let mouseMoved = false

  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || guide.open) return
    if (e.pointerType === "mouse") {
      mouseMoved = false
      if (select(e.clientX, e.clientY)) launch()
      return
    }
    mouse = undefined
    canvas.setPointerCapture(e.pointerId)
    const p = new Vector2(e.clientX, e.clientY)
    fingers.set(e.pointerId, p)
    if (fingers.size > 1) {
      mode = "orbit"
      return
    }
    pivot = p.clone()
    const rect = target.getBoundingClientRect()
    const marker = new Vector2(rect.left + rect.width / 2, rect.top + rect.height / 2)
    mode = !target.hidden && p.distanceTo(marker) < 32 ? "aim" : "tap"
  }
  canvas.onpointerleave = (e) => {
    if (e.pointerType === "mouse") mouse = undefined
  }
  canvas.onpointermove = (e) => {
    const p = new Vector2(e.clientX, e.clientY)
    if (e.pointerType === "mouse") {
      if (guide.open || fingers.size) return
      if (mouse) orbit.rotate((p.x - mouse.x) * 0.32, (p.y - mouse.y) * 0.32)
      mouse = p
      mouseMoved = true
      return
    }
    const prev = fingers.get(e.pointerId)
    if (!prev) return
    fingers.set(e.pointerId, p)
    if (fingers.size > 1) {
      const other = [...fingers.values()].find((v) => v !== p)
      if (other) orbit.zoom(Math.max(1, other.distanceTo(prev)) / Math.max(1, other.distanceTo(p)))
      return
    }
    if (mode === "tap" && p.distanceTo(pivot) > 5) mode = "orbit"
    if (mode === "orbit") orbit.rotate(p.x - prev.x, p.y - prev.y)
    if (mode === "aim") select(p.x, p.y)
  }
  canvas.onpointerup = (e) => {
    if (fingers.has(e.pointerId) && mode !== "orbit") select(e.clientX, e.clientY)
    fingers.delete(e.pointerId)
  }
  canvas.onlostpointercapture = (e) => fingers.delete(e.pointerId)
  canvas.onwheel = (e) => {
    e.preventDefault()
    orbit.zoom(Math.exp(e.deltaY * 0.001))
  }
  function steer(e: PointerEvent) {
    const rect = stick.getBoundingClientRect()
    const r = rect.width / 2
    steering.set((e.clientX - rect.left - r) / r, (e.clientY - rect.top - r) / r).clampLength(0, 1)
    thumb.style.transform = `translate(${steering.x * r * 0.6}px,${steering.y * r * 0.6}px)`
  }
  stick.onpointerdown = (e) => {
    if (joystick !== undefined) return
    joystick = e.pointerId
    stick.setPointerCapture(e.pointerId)
    steer(e)
  }
  stick.onpointermove = (e) => {
    if (e.pointerId === joystick) steer(e)
  }
  stick.onlostpointercapture = () => {
    joystick = undefined
    steering.set(0, 0)
    thumb.style.transform = ""
  }
  window.onkeydown = (e) => {
    if (guide.open || e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey)
      return
    if (e.code === "Space") {
      if (e.target instanceof HTMLButtonElement && e.target.matches(":focus-visible")) return
      e.preventDefault()
      if (!e.repeat) launch()
    }
    if (e.code === "KeyR") {
      mouse = undefined
      reset()
    }
    if (e.code.startsWith("Arrow")) e.preventDefault()
    keys.add(e.code)
  }
  window.onkeyup = (e) => keys.delete(e.code)
  function clear() {
    keys.clear()
    mouse = undefined
    mouseMoved = false
  }
  window.onblur = clear
  return {
    clear,
    // Pick at most once per frame, using the camera pose after movement and zoom.
    pointer(cameraMoved: boolean) {
      if (!mouseMoved && !cameraMoved) return
      mouseMoved = false
      return mouse
    },
    read(dt: number) {
      orbit.yaw += dt * (key("KeyQ") - key("KeyE")) * 1.7
      orbit.zoom(Math.exp(dt * (key("Minus") - key("Equal"))))
      return {
        right: key("KeyD") - key("KeyA") + steering.x,
        forward: key("KeyW") - key("KeyS") - steering.y,
        ax: key("ArrowRight") - key("ArrowLeft"),
        ay: key("ArrowDown") - key("ArrowUp"),
      }
    },
  }
}
