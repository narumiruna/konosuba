import * as T from "three"
import { duration, gate, Orbit, phase, walk } from "./game"
import { controls, get } from "./input"
import { createMegumin } from "./megumin"
import { SpellSound } from "./sound"
import { createSpell } from "./spell"
import { height } from "./terrain"
import { createWorld } from "./world"

const canvas = get<HTMLCanvasElement>("#stage")
const cast = get<HTMLButtonElement>("#cast")
const guide = get<HTMLDialogElement>("#guide")
const notice = get("#notice")
const target = get("#target")
const distance = get("#distance")
const label = get(".name")
const fill = get("#fill")
const mp = get("#mp")
const audio = get("#audio")
const fullscreen = get("#screen")

async function play() {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const world = await createWorld(scene)
  const spell = createSpell(scene)
  const sound = new SpellSound()
  const hero = createMegumin(scene)
  const position = hero.root.position
  const aim = gate.clone()
  const projection = new T.Vector3()
  const orbit = new Orbit()
  const camera = orbit.camera
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  let age = duration
  let time = 0
  let angle = 0
  let last = 0
  let warningUntil = 0

  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 2000 / innerWidth))
    renderer.setSize(innerWidth, innerHeight, false)
  }
  function reset() {
    position.set(-0.81, height(-0.81, 0), 0)
    angle = -0.32
    hero.root.rotation.y = angle
    orbit.yaw = 0
    orbit.elevation = 0.119
    orbit.distance = 4.94
    aim.copy(gate)
    age = duration
    sound.stop()
    warningUntil = 0
  }
  resize()
  reset()
  window.addEventListener("resize", resize)

  function select(x: number, y: number) {
    if (age < duration) return
    const hit = world.pick(
      new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight),
      camera,
    )
    if (!hit) {
      warningUntil = time + 1.25
      return
    }
    warningUntil = 0
    aim.copy(hit)
    angle = Math.atan2(position.x - aim.x, position.z - aim.z)
  }
  function launch() {
    if (age < duration || guide.open) return
    age = 0
    warningUntil = 0
    sound.play()
    angle = Math.atan2(position.x - aim.x, position.z - aim.z)
    if (target.hidden) {
      orbit.yaw = angle
      orbit.elevation = 0.12
    }
  }
  const input = controls(orbit, select, launch, reset)
  cast.onclick = launch
  function syncPause() {
    sound.pause(guide.open || document.hidden)
    input.clear()
    last = 0
  }
  document.onvisibilitychange = syncPause
  get("#help").onclick = (event) => {
    if (event.detail) get("#help").blur()
    guide.showModal()
    syncPause()
  }
  guide.onclose = syncPause
  get("#reset").onclick = reset
  audio.onclick = (event) => {
    if (event.detail) audio.blur()
    sound.toggle()
    audio.ariaPressed = String(sound.enabled)
  }
  fullscreen.hidden = !document.fullscreenEnabled
  fullscreen.onclick = (event) => {
    if (event.detail) fullscreen.blur()
    return document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
  }
  document.onfullscreenchange = () => {
    fullscreen.ariaPressed = String(!!document.fullscreenElement)
  }

  function frame(now: number) {
    const elapsed = last ? Math.max(0, (now - last) / 1000) : 0
    last = now
    if (guide.open || document.hidden) return
    const dt = Math.min(0.16, elapsed)
    time += elapsed
    age = Math.min(duration, age + elapsed)
    const state = phase(age)
    const { right, forward, ax, ay } = input.read(dt)
    const heading = state.ready ? walk(position, right, forward, orbit.yaw, dt) : null
    if (heading !== null) angle = heading
    const shake = reduced.matches ? 0 : Math.sin(age * 63) * state.flash * 0.018
    orbit.follow(position, world.trunks, shake)
    projection.copy(aim).project(camera)
    const x = ((projection.x + 1) * innerWidth) / 2
    const y = ((1 - projection.y) * innerHeight) / 2
    const onScreen =
      Math.abs(projection.x) <= 1 && Math.abs(projection.y) <= 1 && Math.abs(projection.z) < 1
    if (ax || ay)
      select(
        (onScreen ? x : innerWidth / 2) + ax * dt * 235,
        (onScreen ? y : innerHeight * 0.58) + ay * dt * 235,
      )
    target.hidden = !state.ready || !onScreen
    target.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
    const meters = `${Math.round(aim.distanceTo(position))} m`
    if (distance.textContent !== meters) distance.textContent = meters
    cast.disabled = !state.ready
    if (label.textContent !== state.label) label.textContent = state.label
    fill.style.transform = `scaleX(${state.mana})`
    const power = `${Math.round(state.mana * 100)} / 100`
    if (mp.textContent !== power) mp.textContent = power
    const message = time < warningUntil ? "請瞄準地面、山壁或城堡" : state.chant
    if (notice.textContent !== message) notice.textContent = message
    const motion = reduced.matches ? 0 : time
    hero.animate(
      motion,
      dt,
      heading !== null,
      angle,
      state.raise,
      state.raise * 0.57 + state.flash,
      state.fallen,
    )
    world.update(motion, state.daylight, camera, position)
    spell(age, hero.root, hero.jewel, aim, camera, reduced.matches, motion)
    renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(frame)
}

play().catch((error) => {
  notice.textContent = "無法載入遊戲，請確認瀏覽器支援 WebGL 2 並重新整理。"
  console.error(error)
})
