import { claudeFailure, falFailure } from '../../supabase/functions/garment-intake/failures.ts'

it.each([
  [400, 'Your credit balance is too low to access the Anthropic API.', /credit is empty/],
  [400, 'output_config: unknown field', /failed \(400\)/],
  [401, 'invalid x-api-key', /refused the API key/],
  [429, 'rate limit', /limit reached/],
  [529, 'Overloaded', /overloaded/],
  [undefined, 'Connection error.', /did not answer/],
])('Claude %s %s', (status, detail, expected) => expect(claudeFailure(status, detail)).toMatch(expected))

it.each([
  [403, '{"detail":"User is locked. Reason: Exhausted balance."}', /credit is empty/],
  [401, '{"detail":"Unauthorized"}', /refused the API key/],
  [422, '{"detail":"bad image"}', /failed \(422\)/],
  [500, 'boom', /is down/],
])('fal.ai %s %s', (status, detail, expected) => expect(falFailure(status, detail)).toMatch(expected))
