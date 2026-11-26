export interface StageConfig {
  stageName: string
  /** QBO API base URL. Required per stage so a new stage can never silently inherit the sandbox. */
  qboBaseUrl: string
  env?: { account: string; region: string }
}

export const QBO_SANDBOX_BASE_URL = 'https://sandbox-quickbooks.api.intuit.com/v3/company'
export const QBO_PRODUCTION_BASE_URL = 'https://quickbooks.api.intuit.com/v3/company'

export const stages: StageConfig[] = [
  { stageName: 'Beta', qboBaseUrl: QBO_SANDBOX_BASE_URL },
  {
    stageName: 'Prod',
    qboBaseUrl: QBO_PRODUCTION_BASE_URL,
    env: { account: '639914975031', region: 'us-west-2' },
  },
]
