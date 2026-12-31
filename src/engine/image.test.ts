import { fitWithin, visibleBox } from './image'

describe('fitWithin', () => {
  it('shrinks to the long side, whichever it is', () => {
    expect(fitWithin({ width: 4032, height: 3024 }, 1024)).toEqual({ width: 1024, height: 768 })
    expect(fitWithin({ width: 3024, height: 4032 }, 1024)).toEqual({ width: 768, height: 1024 })
  })
  it('never enlarges or reaches zero', () => {
    expect(fitWithin({ width: 300, height: 200 }, 1024)).toEqual({ width: 300, height: 200 })
    expect(fitWithin({ width: 5000, height: 1 }, 1024)).toEqual({ width: 1024, height: 1 })
  })
})

describe('visibleBox', () => {
  const size = { width: 5, height: 4 }
  const pixels = (...points: [number, number, number][]) => {
    const rgba = new Uint8ClampedArray(size.width * size.height * 4)
    for (const [x, y, alpha] of points) rgba[(y * size.width + x) * 4 + 3] = alpha
    return rgba
  }
  it('wraps the visible pixels and ignores haze', () => {
    expect(visibleBox(pixels([1, 1, 255], [3, 2, 255], [0, 0, 5]), size)).toEqual({ x: 1, y: 1, width: 3, height: 2 })
  })
  it('keeps pixels on the outer edge', () => {
    expect(visibleBox(pixels([0, 0, 255], [4, 3, 255]), size)).toEqual({ x: 0, y: 0, width: 5, height: 4 })
  })
  it('returns null for an empty picture', () => expect(visibleBox(pixels(), size)).toBeNull())
})
