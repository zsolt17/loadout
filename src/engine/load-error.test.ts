import { describeLoadError } from './load-error'

const failure = (status: number, message = 'x') => Object.assign(new Error(message), { status })

describe('describeLoadError', () => {
  it('reports no internet first, whatever the error was', () => {
    expect(describeLoadError(failure(0), false).kind).toBe('offline')
    expect(describeLoadError(failure(403), false).kind).toBe('offline')
  })

  it.each([0, 502, 503, 504, 522, 540])('treats status %i as an unreachable backend', (status) => {
    const e = describeLoadError(failure(status), true)
    expect(e.kind).toBe('unreachable')
    expect(e.message).toBe('The backend may be paused. Resume it in the Supabase dashboard, then retry.')
  })

  it.each([400, 401, 403, 404, 500])('shows the real message for status %i', (status) => {
    expect(describeLoadError(failure(status, 'permission denied'), true)).toMatchObject({
      kind: 'other',
      message: 'permission denied',
    })
  })

  it('copes with errors that carry no status or message', () => {
    expect(describeLoadError(new Error('boom'), true)).toMatchObject({ kind: 'other', message: 'boom' })
    expect(describeLoadError('plain text', true).message).toBe('plain text')
    expect(describeLoadError(undefined, true).kind).toBe('other')
  })
})
