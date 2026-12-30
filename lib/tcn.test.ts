import { describe, expect, it } from 'vitest'

import { decodeTcn } from './tcn'

describe('decodeTcn', () => {
  it('decodes ordinary moves for both sides', () => {
    // 1. e4 e5 2. Nf3 Nc6
    expect(decodeTcn('mC0Kgv5Q')).toEqual([
      { from: 'e2', to: 'e4' },
      { from: 'e7', to: 'e5' },
      { from: 'g1', to: 'f3' },
      { from: 'b8', to: 'c6' },
    ])
  })

  it('maps the four corners of the board', () => {
    expect(decodeTcn('ah')).toEqual([{ from: 'a1', to: 'h1' }])
    expect(decodeTcn('4?')).toEqual([{ from: 'a8', to: 'h8' }])
  })

  it.each([
    ['q', '{~}'],
    ['n', '(^)'],
    ['r', '[_]'],
    ['b', '@#$'],
  ])('decodes promotion to %s straight ahead and on both captures', (promotion, [left, ahead, right]) => {
    // X is the code for b7 and j the code for b2.
    expect(decodeTcn(`X${left}X${ahead}X${right}`)).toEqual([
      { from: 'b7', to: 'a8', promotion },
      { from: 'b7', to: 'b8', promotion },
      { from: 'b7', to: 'c8', promotion },
    ])
    expect(decodeTcn(`j${left}j${ahead}j${right}`)).toEqual([
      { from: 'b2', to: 'a1', promotion },
      { from: 'b2', to: 'b1', promotion },
      { from: 'b2', to: 'c1', promotion },
    ])
  })

  it('reports variant piece drops without a starting square', () => {
    expect(decodeTcn('&C')).toEqual([{ drop: 'q', to: 'e4' }])
  })

  it('returns no moves for an empty string', () => {
    expect(decodeTcn('')).toEqual([])
  })

  it.each([
    ['an odd number of characters', 'mC0'],
    ['a character outside the alphabet', 'm C0'],
    ['a starting code that is neither a square nor a drop', '{C'],
  ])('rejects %s', (_reason, tcn) => {
    expect(decodeTcn(tcn)).toBeNull()
  })
})
