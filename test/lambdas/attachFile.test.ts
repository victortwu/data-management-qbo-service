import { handleAttachFile } from '../../lambdas/purchases/handlers/attachFile'

jest.mock('../../lambdas/shared/utils/qboClient', () => ({
  getValidAccessToken: jest.fn().mockResolvedValue('at'),
}))

const body = JSON.stringify({ fileName: 'a.pdf', contentType: 'application/pdf', content: 'AAAA' })
const ddb = {} as never

describe('handleAttachFile QBO_BASE_URL handling', () => {
  const original = process.env.QBO_BASE_URL

  afterEach(() => {
    if (original === undefined) delete process.env.QBO_BASE_URL
    else process.env.QBO_BASE_URL = original
  })

  test('fails fast without calling QBO when QBO_BASE_URL is unset', async () => {
    delete process.env.QBO_BASE_URL
    global.fetch = jest.fn()
    await expect(handleAttachFile(ddb, 'p1', body)).rejects.toThrow('QBO_BASE_URL')
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test('uploads to the configured base URL', async () => {
    process.env.QBO_BASE_URL = 'https://qbo.test/v3/company'
    global.fetch = jest
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ AttachableResponse: [{ Attachable: { Id: '9' } }] })),
      )
    const res = await handleAttachFile(ddb, 'p1', body)
    expect(res.statusCode).toBe(201)
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toMatch(
      /^https:\/\/qbo\.test\/v3\/company\/.*\/upload\?/,
    )
  })
})
