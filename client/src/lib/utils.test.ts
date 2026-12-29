import { describe, expect, it } from 'vitest'
import {
  daysUntil,
  fullName,
  initials,
  isOverdue,
  scoreTone,
  toCsv,
  projectStatusLabel,
  taskStatusLabel,
} from './utils'

describe('identity helpers', () => {
  it('builds initials and falls back to U', () => {
    expect(initials('Ali', 'Hassan')).toBe('AH')
    expect(initials()).toBe('U')
  })

  it('builds a full name', () => {
    expect(fullName({ firstName: 'Sara', lastName: 'Ahmed' })).toBe('Sara Ahmed')
    expect(fullName(null)).toBe('Unknown user')
  })
})

describe('score helpers', () => {
  it('maps scores to colour tones', () => {
    expect(scoreTone(90)).toBe('text-emerald-600')
    expect(scoreTone(75)).toBe('text-blue-600')
    expect(scoreTone(55)).toBe('text-amber-600')
    expect(scoreTone(20)).toBe('text-red-600')
  })

  it('detects overdue tasks but ignores approved work', () => {
    const past = new Date(Date.now() - 86_400_000).toISOString()
    expect(isOverdue({ dueDate: past, status: 'IN_PROGRESS' })).toBe(true)
    expect(isOverdue({ dueDate: past, status: 'APPROVED' })).toBe(false)
  })

  it('computes days until a date', () => {
    const inTwoDays = new Date(Date.now() + 2 * 86_400_000).toISOString()
    expect(daysUntil(inTwoDays)).toBeGreaterThanOrEqual(1)
    expect(daysUntil(null)).toBe(0)
  })
})

describe('CSV export', () => {
  it('escapes commas and quotes', () => {
    const csv = toCsv([{ name: 'Ali, Hassan', note: 'said "hello"' }])
    expect(csv).toBe('name,note\n"Ali, Hassan","said ""hello"""')
  })

  it('returns an empty string for no rows', () => {
    expect(toCsv([])).toBe('')
  })
})

describe('labels', () => {
  it('exposes human readable status labels', () => {
    expect(projectStatusLabel.IN_PROGRESS).toBe('In progress')
    expect(taskStatusLabel.REVISION_REQUIRED).toBe('Revision required')
  })
})
