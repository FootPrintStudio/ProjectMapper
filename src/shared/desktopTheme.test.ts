import { describe, expect, it } from 'vitest'
import { cssColorLuminance, parseMintThemeName } from './desktopTheme'

describe('cssColorLuminance', () => {
  it('reads hex, short hex and rgb colours', () => {
    expect(cssColorLuminance('#000000')).toBe(0)
    expect(cssColorLuminance('#ffffff')).toBeCloseTo(1, 5)
    expect(cssColorLuminance('#fff')).toBeCloseTo(1, 5)
    expect(cssColorLuminance('rgb(255, 255, 255)')).toBeCloseTo(1, 5)
    expect(cssColorLuminance('rgba(0, 0, 0, 0.87)')).toBe(0)
  })

  it('returns null for colours it cannot parse', () => {
    expect(cssColorLuminance('alpha(white, 0.5)')).toBeNull()
    expect(cssColorLuminance('')).toBeNull()
  })

  it('separates the dark content of Mint-Y-Dark from the light content of Mint-L-Darker', () => {
    expect(cssColorLuminance('#2e2e33')!).toBeLessThan(0.5)
    expect(cssColorLuminance('#F0F0F0')!).toBeGreaterThan(0.5)
    // ...while Mint-L-Darker keeps dark window chrome (wm_bg).
    expect(cssColorLuminance('#2f2f2f')!).toBeLessThan(0.35)
  })
})

describe('parseMintThemeName', () => {
  it('parses style, appearance and colour', () => {
    expect(parseMintThemeName('Mint-L-Darker-Orange')).toMatchObject({
      style: 'l',
      appearance: 'darker',
      colorName: 'Orange'
    })
    expect(parseMintThemeName('Mint-Y-Dark-Aqua')).toMatchObject({
      style: 'y',
      appearance: 'dark',
      colorName: 'Aqua'
    })
    expect(parseMintThemeName('Adwaita')).toBeNull()
  })
})
