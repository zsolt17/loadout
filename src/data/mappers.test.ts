import { rowToGarment } from './mappers'

it('maps a garment row to an app object', () => {
  expect(
    rowToGarment({
      id: 'g1',
      name: null,
      category: 'shoes',
      status: 'wash',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    })
  ).toEqual({
    id: 'g1',
    name: null,
    category: 'shoes',
    status: 'wash',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-02T00:00:00Z',
  })
})
