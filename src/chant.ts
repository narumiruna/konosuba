import type { Chant } from "./game"
import type { setupLanguage } from "./i18n"
import { get } from "./input"

const sources = import.meta.glob<string>("./audio/chant-*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
})

type Clip = { audio: AudioBuffer; chant?: Chant }

async function decode(clip: Blob) {
  if (!window.AudioContext || clip.size > 10_000_000) throw new Error("Unsupported audio")
  const decoder = new OfflineAudioContext(1, 1, 44100)
  const audio = await decoder.decodeAudioData(await clip.arrayBuffer())
  if (audio.duration > 30) throw new Error("Chant exceeds 30 seconds")
  return audio
}

async function load(chant: Chant, path: string): Promise<Clip | undefined> {
  const url = sources[path]
  if (!url || !window.AudioContext) return
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (response.ok) return { chant, audio: await decode(await response.blob()) }
  } catch {
    // A missing or unsupported recording must not prevent the other one from playing.
  }
}

export async function setupChant(messages: ReturnType<typeof setupLanguage>) {
  const mode = get<HTMLSelectElement>("#voice-mode")
  const file = get<HTMLInputElement>("#voice-file")
  const choose = get<HTMLButtonElement>("#voice-choose")
  const clear = get<HTMLButtonElement>("#voice-clear")
  const status = get("#voice-status")
  const label = document.createElement("span")
  const name = document.createElement("span")
  status.append(label, name)

  const recordings = await Promise.all([
    load("castle", "./audio/chant-s1e4.mp3"),
    load("thunder", "./audio/chant-s2e5.mp3"),
  ])
  const available = recordings.filter((clip) => clip !== undefined)
  for (const option of mode.options) {
    if (option.value === "custom" || option.value === "off") continue
    option.disabled =
      option.value === "random"
        ? !available.length
        : !available.some((clip) => clip.chant === option.value)
  }
  const initial = available.length ? "random" : "off"
  mode.value = initial
  let custom: Clip | undefined
  const customOption = get<HTMLOptionElement>('#voice-mode option[value="custom"]')

  function show(key: "voiceLoading" | "voiceReady" | "voiceError", clip = "") {
    label.dataset.i18n = key
    label.textContent = messages()[key]
    name.textContent = clip ? ` · ${clip}` : ""
    status.scrollIntoView({ block: "nearest" })
  }

  choose.onclick = () => file.click()
  file.onchange = async () => {
    const clip = file.files?.[0]
    if (!clip) return
    file.value = ""
    choose.disabled = clear.disabled = mode.disabled = true
    show("voiceLoading")
    try {
      custom = { audio: await decode(clip) }
      customOption.hidden = clear.hidden = false
      mode.value = "custom"
      show("voiceReady", clip.name)
    } catch {
      show("voiceError")
    } finally {
      choose.disabled = clear.disabled = mode.disabled = false
    }
  }
  clear.onclick = () => {
    custom = undefined
    if (mode.value === "custom") mode.value = initial
    delete label.dataset.i18n
    label.textContent = name.textContent = ""
    customOption.hidden = clear.hidden = true
    choose.focus()
  }
  return (): Clip | undefined => {
    if (mode.value === "custom") return custom
    if (mode.value === "random") return available[Math.floor(Math.random() * available.length)]
    return available.find((clip) => clip.chant === mode.value)
  }
}
