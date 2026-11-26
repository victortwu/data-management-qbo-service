/**
 * Resolves the QBO API base URL from the environment. There is deliberately no
 * default: a missing value must fail loudly rather than fall back to the sandbox.
 */
export const getQboBaseUrl = (): string => {
  const baseUrl = process.env.QBO_BASE_URL
  if (!baseUrl) {
    throw new Error('QBO_BASE_URL environment variable is not set')
  }
  return baseUrl
}
