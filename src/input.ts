import { Vector2 } from "three"
import type { Orbit } from "./game"

export function get<E extends HTMLElement = HTMLElement>(id: string) {
  const element = document.querySelector<E>(id)
  if (!element) throw new Error(`Missing ${id}`)
  return element
}

export function controls(
  orbit: Orbit,
  select: (x: number, y: number) => void,
  launch: () => void,
  jump: () => void,
  reset: () => void,
  onLock: () => void,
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

  const locked = () => document.pointerLockElement === canvas
  let failedUntil = 0
  function lockFailed() {
    failedUntil = performance.now() + 3500
  }
  async function enter() {
    if (locked()) return
    try {
      await canvas.requestPointerLock()
    } catch {
      lockFailed()
    }
  }
  document.addEventListener("pointerlockerror", lockFailed)
  document.addEventListener("pointerlockchange", () => {
    keys.clear()
    canvas.toggleAttribute("data-locked", locked())
    if (locked()) {
      if (guide.open || document.hidden) return document.exitPointerLock()
      failedUntil = 0
      onLock()
    }
  })
  canvas.oncontextmenu = (e) => {
    if (locked()) e.preventDefault()
  }
  canvas.onmousemove = (e) => {
    if (locked() && !guide.open) orbit.rotate(e.movementX * 0.4, e.movementY * 0.4)
  }
  canvas.onpointerdown = (e) => {
    if (guide.open) return
    if (e.pointerType === "mouse") {
      if (e.button === 0) void enter()
      if (e.button === 2 && locked()) launch()
      return
    }
    if (e.button !== 0 || locked()) return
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
  canvas.onpointermove = (e) => {
    const prev = fingers.get(e.pointerId)
    if (!prev) return
    const p = new Vector2(e.clientX, e.clientY)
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
    if ((e.code === "Escape" || e.code === "Tab") && locked()) document.exitPointerLock()
    if (e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter") {
      if (e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === "Space") jump()
      else launch()
      return
    }
    if (e.code === "KeyR") reset()
    if (e.code.startsWith("Arrow")) e.preventDefault()
    keys.add(e.code)
  }
  window.onkeyup = (e) => {
    keys.delete(e.code)
  }
  function clear() {
    keys.clear()
    if (locked()) document.exitPointerLock()
  }
  window.onblur = clear
  return {
    clear,
    locked,
    lockFailed: () => performance.now() < failedUntil,
    read(dt: number) {
      const ax = key("ArrowRight") - key("ArrowLeft")
      const ay = key("ArrowDown") - key("ArrowUp")
      if (locked() && (ax || ay)) orbit.rotate(ax * dt * 235, ay * dt * 235)
      orbit.yaw += dt * (key("KeyQ") - key("KeyE")) * 1.7
      orbit.zoom(Math.exp(dt * (key("Minus") - key("Equal"))))
      return {
        right: key("KeyD") - key("KeyA") + steering.x,
        forward: key("KeyW") - key("KeyS") - steering.y,
        running: keys.has("ShiftLeft") || keys.has("ShiftRight"),
        ax,
        ay,
      }
    },
  }
}
