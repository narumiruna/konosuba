import { expect, test } from "vitest"
import { duration, impact, phase } from "../src/game"
import { chooseLanguage, locales } from "../src/i18n"

test.each([
  ["tw", ["en-US"], "tw"],
  ["jp", ["zh-TW"], "jp"],
  [null, ["ja-JP", "en"], "jp"],
  [null, ["zh-Hant-TW"], "tw"],
  ["unknown", ["de", "en-GB"], "en"],
  ["constructor", ["fr"], "tw"],
] as const)("selects %s with browser languages %j", (saved, preferred, expected) => {
  expect(chooseLanguage(saved, preferred)).toBe(expected)
})

test.each(Object.entries(locales))(
  "%s has all messages, chant cues and the recovery timer",
  (_, strings) => {
    expect(Object.keys(strings).sort()).toEqual(Object.keys(locales.tw).sort())
    for (const value of Object.values(strings)) expect(value.trim()).not.toBe("")
    expect(strings.recovery).toContain("{seconds}")
    for (const age of [0, 1.5, 2.8, impact + 1, duration]) {
      const { label, chant } = phase(age)
      expect(strings[label]).toBeTruthy()
      if (chant) expect(strings[chant]).toBeTruthy()
    }
  },
)
