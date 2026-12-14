import en from "./locales/en.json"
import jp from "./locales/jp.json"
import tw from "./locales/tw.json"

export const locales = { en, jp, tw } satisfies Record<string, typeof tw>
type Language = keyof typeof locales
const storageKey = "konosuba.language"

function isLanguage(value: string | null): value is Language {
  return value !== null && Object.hasOwn(locales, value)
}

export function chooseLanguage(saved: string | null, preferred: readonly string[]): Language {
  if (isLanguage(saved)) return saved
  for (const tag of preferred) {
    switch (tag.toLowerCase().split("-")[0]) {
      case "en":
        return "en"
      case "ja":
        return "jp"
      case "zh":
        return "tw"
    }
  }
  return "tw"
}

export function setupLanguage(picker: HTMLSelectElement) {
  let saved = null
  try {
    saved = localStorage.getItem(storageKey)
  } catch {
    // The browser can block access to storage.
  }
  let language = chooseLanguage(saved, navigator.languages)
  for (const [code, strings] of Object.entries(locales)) {
    const option = new Option(strings.languageName, code)
    option.lang = strings.lang
    picker.add(option)
  }

  function render() {
    picker.value = language
    const strings = locales[language]
    document.documentElement.lang = strings.lang
    for (const element of document.querySelectorAll<HTMLElement>("[data-i18n]")) {
      const key = element.dataset.i18n as keyof typeof strings
      element.textContent = strings[key]
    }
    for (const element of document.querySelectorAll<HTMLElement>("[data-label]")) {
      const key = element.dataset.label as keyof typeof strings
      element.ariaLabel = strings[key]
      if (element.matches("button, select")) element.title = strings[key]
    }
  }

  render()
  picker.onchange = () => {
    if (!isLanguage(picker.value)) return
    language = picker.value
    render()
    if (!picker.matches(":focus-visible")) picker.blur()
    try {
      localStorage.setItem(storageKey, language)
    } catch {
      // The selected language still applies to this session.
    }
  }
  return () => locales[language]
}
