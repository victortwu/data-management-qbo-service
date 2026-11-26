import { getQboBaseUrl } from '../../lambdas/shared/utils/qboBaseUrl'
import { qboFetch } from '../../lambdas/shared/utils/qboClient'

jest.mock('../../lambdas/shared/utils/getClientSecret', () => ({
  getClientSecret: jest.fn(),
}))

describe('QBO_BASE_URL handling', () => {
  const original = process.env.QBO_BASE_URL

  afterEach(() => {
    if (original === undefined) delete process.env.QBO_BASE_URL
    else process.env.QBO_BASE_URL = original
  })

  test('getQboBaseUrl returns the configured value', () => {
    process.env.QBO_BASE_URL = 'https://qbo.test/v3/company'
    expect(getQboBaseUrl()).toBe('https://qbo.test/v3/company')
  })

  test.each([undefined, ''])('getQboBaseUrl throws when unset (%p)', (value) => {
    if (value === undefined) delete process.env.QBO_BASE_URL
    else process.env.QBO_BASE_URL = value
    expect(() => getQboBaseUrl()).toThrow('QBO_BASE_URL environment variable is not set')
  })

  test('qboFetch fails fast without calling QBO when QBO_BASE_URL is unset', async () => {
    delete process.env.QBO_BASE_URL
    global.fetch = jest.fn()
    await expect(qboFetch('at', 'realm', '/query')).rejects.toThrow('QBO_BASE_URL')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test('qboFetch calls the configured base URL', async () => {
    process.env.QBO_BASE_URL = 'https://qbo.test/v3/company'
    global.fetch = jest.fn().mockResolvedValue(new Response('{}'))
    await qboFetch('at', 'realm', '/query')
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe(
      'https://qbo.test/v3/company/realm/query',
    )
  })
})
