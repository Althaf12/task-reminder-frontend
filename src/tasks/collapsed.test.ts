import { describe, expect, it } from 'vitest'
import { parseCollapsed, toggled } from './collapsed'

describe('collapsed groups', () => {
  it('collapses an open group and opens a collapsed one', () => {
    const once = toggled(new Set(), 'home:category:Office')
    expect([...once]).toEqual(['home:category:Office'])
    expect([...toggled(once, 'home:category:Office')]).toEqual([])
  })

  it('reads back what was stored', () => {
    expect([...parseCollapsed(JSON.stringify(['a', 'b']))]).toEqual(['a', 'b'])
  })

  it('starts with everything open when nothing usable is stored', () => {
    for (const raw of [null, 'not json', '{"a":1}', 'null']) expect(parseCollapsed(raw).size).toBe(0)
  })
})
