import * as T from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { setupChant } from "./chant"
import {
  chantTiming,
  duration,
  gate,
  impact,
  jumpDuration,
  jumpHeight,
  Orbit,
  phase,
  walk,
} from "./game"
import { setupLanguage } from "./i18n"
import { controls, get } from "./input"
import { createMegumin } from "./megumin"
import { trailPositionStore, trailStart } from "./position-save"
import { GameSound } from "./sound"
import { createSpell } from "./spell"
import { height, roadside } from "./terrain"
import { createWorld } from "./world"

const messages = setupLanguage(get<HTMLSelectElement>("#language"))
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
  const sound = new GameSound()
  const [world, chooseChant, model] = await Promise.all([
    createWorld(scene),
    setupChant(messages),
    new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/megumin/megumin.gltf`),
  ])
  const spell = createSpell(scene)
  const hero = createMegumin(model.scene)
  scene.add(hero.root)
  // Track the trail separately so jumping does not move the camera or the reticle.
  const position = new T.Vector3()
  const positionStore = trailPositionStore()
  let savedPosition = positionStore.load() ?? trailStart
  let nextPositionSave = 0
  const aim = gate.clone()
  const surface = new T.Vector3(0, 0, 1)
  const projection = new T.Vector3()
  const orbit = new Orbit()
  const camera = orbit.camera
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  let age = duration
  let castAt = 0
  let timing = chantTiming()
  let time = 0
  let angle = 0
  let last = 0
  let valid = true
  let previewAt = -Infinity
  let jumpedAt = -Infinity

  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 2000 / innerWidth))
    renderer.setSize(innerWidth, innerHeight, false)
  }
  function checkpoint(force = false) {
    const { x, z } = position
    if (!force && x === savedPosition.x && z === savedPosition.z) return
    if (positionStore.save(position)) savedPosition = { x, z }
  }

  function reset(start = trailStart) {
    position.set(start.x, height(start.x, start.z), start.z)
    hero.root.position.copy(position)
    jumpedAt = -Infinity
    angle = -0.32
    hero.root.rotation.y = angle
    orbit.reset()
    aim.copy(gate)
    surface.set(0, 0, 1)
    valid = true
    previewAt = -Infinity
    last = 0
    age = duration
    sound.stop()
    world.reset()
    if (input.locked()) centerAim()
  }

  function select(x: number, y: number) {
    if (age < duration || guide.open) return
    const hit = world.pick(
      new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight),
      camera,
    )
    setTarget(hit)
  }
  function setTarget(hit: ReturnType<typeof world.pick>) {
    valid = !!hit
    if (!hit) return
    aim.copy(hit.point)
    surface.copy(hit.normal)
    previewAt = time
    if (!input.locked()) angle = Math.atan2(position.x - aim.x, position.z - aim.z)
  }
  function pickCenter() {
    orbit.follow(position, world.trunks, 0)
    select(innerWidth / 2, innerHeight / 2)
  }
  function jump() {
    if (age >= duration && time - jumpedAt >= jumpDuration) jumpedAt = time
  }
  function launch() {
    if (age < duration || guide.open) return
    // A mouse movement and right-click can arrive between two rendered frames.
    if (input.locked()) pickCenter()
    if (!valid) return
    age = 0
    previewAt = -Infinity
    castAt = time
    const clip = chooseChant()
    timing = chantTiming(clip?.audio.duration, clip?.chant)
    sound.play(timing, position.distanceTo(aim), clip?.audio)
    angle = Math.atan2(position.x - aim.x, position.z - aim.z)
    if (!projectAim()) {
      orbit.yaw = angle
      orbit.elevation = 0.12
    }
  }
  function centerAim() {
    const atStart = age === duration && valid && aim.equals(gate)
    if (atStart) orbit.follow(position, world.trunks, 0)
    orbit.beginMouseLook(atStart && projectAim() ? gate : undefined)
    pickCenter()
  }
  function restart() {
    reset()
    checkpoint(true)
  }
  const input = controls(orbit, select, launch, jump, restart, centerAim)
  resize()
  reset(savedPosition)
  window.addEventListener("pagehide", () => checkpoint())
  window.addEventListener("resize", resize)
  cast.onclick = launch
  // Unlock on a real input gesture; animation frames cannot start Web Audio on their own.
  function unlockAudio(event: Event) {
    if (event.isTrusted && !guide.open && !document.hidden) sound.unlock()
  }
  window.addEventListener("keydown", unlockAudio, true)
  window.addEventListener("pointerup", unlockAudio, true)
  function syncPause() {
    sound.pause(guide.open || document.hidden)
    input.clear()
    last = 0
  }
  document.onvisibilitychange = () => {
    if (document.hidden) checkpoint()
    syncPause()
  }
  get("#help").onclick = (event) => {
    if (event.detail) get("#help").blur()
    guide.showModal()
    syncPause()
  }
  guide.onclose = syncPause
  get("#reset").onclick = restart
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

  function projectAim() {
    projection.copy(aim).project(camera)
    return Math.abs(projection.x) <= 1 && Math.abs(projection.y) <= 1 && Math.abs(projection.z) < 1
  }

  function frame(now: number) {
    const elapsed = last ? Math.max(0, (now - last) / 1000) : 0
    last = now
    if (guide.open || document.hidden) return
    const dt = Math.min(0.16, elapsed)
    time += elapsed
    const wasCasting = age < duration
    if (wasCasting) {
      const next = timing.age(time - castAt)
      if (age < impact && next >= impact) {
        const material = world.destroy(aim, reduced.matches)
        if (material && next < impact + 2) sound.breakApart(material)
      }
      age = next
      if (age >= impact) world.updateDebris(age - impact)
    }
    const state = phase(age)
    const { right, forward, running, ax, ay } = input.read(dt)
    const heading = state.ready ? walk(position, right, forward, orbit.yaw, dt, running) : null
    const jumpAge = time - jumpedAt
    const lift = jumpHeight(jumpAge)
    hero.root.position.copy(position).y += lift
    if (heading !== null) {
      angle = heading
      // Save periodically too: mobile browsers may discard a tab without firing pagehide.
      if (now >= nextPositionSave) {
        checkpoint()
        nextPositionSave = now + 1500
      }
    }
    const shake = reduced.matches ? 0 : Math.sin(age * 63) * state.flash * 0.018
    const moved = orbit.follow(position, world.trunks, shake)
    if (!reduced.matches && !state.ready) orbit.frameBlast(aim, age)
    if (state.ready && moved && elapsed > 0) previewAt = time
    const locked = input.locked()
    if (locked && state.ready && (moved || wasCasting)) {
      select(innerWidth / 2, innerHeight / 2)
    } else if (!locked && wasCasting && state.ready) {
      setTarget(world.retarget(aim, camera))
    } else if (!locked && (ax || ay)) {
      const visible = valid && projectAim()
      select(
        (visible ? (projection.x + 1) / 2 : 0.5) * innerWidth + ax * dt * 235,
        (visible ? (1 - projection.y) / 2 : 0.58) * innerHeight + ay * dt * 235,
      )
    }
    target.hidden = !state.ready || (!locked && (!valid || !projectAim()))
    const x = locked ? innerWidth / 2 : ((projection.x + 1) * innerWidth) / 2
    const y = locked ? innerHeight / 2 : ((1 - projection.y) * innerHeight) / 2
    target.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
    const meters = valid ? `${Math.round(aim.distanceTo(position))} m` : ""
    if (distance.textContent !== meters) distance.textContent = meters
    cast.disabled = !state.ready || !valid
    const text = messages()
    const action =
      state.label === "recovery"
        ? text.recovery.replace("{seconds}", String(state.seconds))
        : text[state.label]
    if (label.textContent !== action) label.textContent = action
    fill.style.transform = `scaleX(${state.mana})`
    const power = `${Math.round(state.mana * 100)} / 100`
    if (mp.textContent !== power) mp.textContent = power
    const subtitle = state.ready ? "" : (timing.subtitle(time - castAt) ?? state.chant)
    const message = subtitle
      ? text[subtitle]
      : input.lockFailed()
        ? text.lockFailed
        : !valid
          ? text.invalidTarget
          : ""
    if (notice.textContent !== message) notice.textContent = message
    const motion = reduced.matches ? 0 : time
    const speech =
      !subtitle || age >= impact ? "silent" : subtitle === "chantFinal" ? "shout" : "chant"
    const contact = hero.animate(
      motion,
      dt,
      heading === null ? "idle" : running ? "run" : "walk",
      angle,
      state.raise,
      state.raise * 0.57 + state.flash,
      state.fallen,
      lift,
      speech,
    )
    if (contact && jumpAge >= jumpDuration) {
      sound.footstep(running, roadside(position.x, position.z) > -0.15)
    }
    sound.update(!state.ready)
    world.update(motion, state.daylight, camera, position)
    const preview =
      target.hidden || !valid ? 0 : 1 - T.MathUtils.smoothstep(time - previewAt, 0.45, 1.25)
    spell(age, hero.root, hero.jewel, aim, camera, reduced.matches, motion, surface, preview)
    renderer.render(scene, camera)
  }
  delete notice.dataset.i18n
  delete label.dataset.i18n
  renderer.setAnimationLoop(frame)
}

play().catch((error) => {
  notice.dataset.i18n = "loadError"
  notice.textContent = messages().loadError
  console.error(error)
})
