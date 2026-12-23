// Run with node --experimental-strip-types --test tests/growth-selection.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { nearest } from '../src/liquid-glass/selectionGesture.ts'

const cell = (x, y, width) => ({ x, y, width, height: 40 })

test('growth tabs in two rows keep their own hit targets after wrapping', () => {
  const choices = [cell(80, 24, 150), cell(236, 24, 150), cell(80, 70, 150), cell(236, 70, 150)]
  for (const item of choices) {
    for (const dx of [-74, 0, 74]) {
      for (const dy of [-19, 0, 19]) assert.equal(nearest(choices, item.x + dx, item.y + dy), item)
    }
  }
})

test('use the actual bounds of each label when the columns have different widths', () => {
  const choices = [cell(65, 23, 120), cell(215, 23, 170), cell(110, 69, 210), cell(260, 69, 80)]
  assert.equal(nearest(choices, 200, 65), choices[2])
  assert.equal(nearest(choices, 200, 15), choices[1])
  assert.equal(nearest(choices.slice(0, 2), 300, 21), choices[1])
})

test('a diagonal drag keeps its last cell in the gutter until it reaches a button', () => {
  const choices = [cell(80, 24, 150), cell(236, 24, 150), cell(80, 70, 150), cell(236, 70, 150)]
  for (const previous of choices) {
    for (const dx of [-0.5, 0, 0.5]) {
      for (const dy of [-0.5, 0, 0.5]) {
        assert.equal(nearest(choices, 158 + dx, 47 + dy, previous), previous)
      }
    }
    for (const next of choices) {
      assert.equal(nearest(choices, next.x, next.y, previous), next)
    }
  }
})
