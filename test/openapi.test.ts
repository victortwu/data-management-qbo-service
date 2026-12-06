import * as cdk from 'aws-cdk-lib'
import { Template } from 'aws-cdk-lib/assertions'
import * as fs from 'fs'
import * as path from 'path'
import { QboServiceStack } from '../lib/stacks/qbo-service-stack'
import { stages } from '../config'

// shortcut: js-yaml is a transitive dependency (via jest), untyped here; add it to
// devDependencies if the tooling tree ever stops providing it.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const yaml = require('js-yaml') as { load: (text: string) => unknown }

const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']
const OPEN_ROUTES = ['GET /auth/connect', 'GET /auth/callback', 'GET /auth/disconnect']

interface Operation {
  operationId?: string
  security?: unknown[]
}
interface Spec {
  openapi: string
  security?: unknown[]
  paths: Record<string, Record<string, Operation>>
}

const spec = yaml.load(
  fs.readFileSync(path.join(__dirname, '../docs/openapi.yaml'), 'utf8'),
) as Spec

const specOperations = new Map<string, Operation>()
for (const [p, item] of Object.entries(spec.paths)) {
  for (const method of HTTP_METHODS) {
    if (item[method]) specOperations.set(`${method.toUpperCase()} ${p}`, item[method])
  }
}

const stage = stages.find((s) => s.stageName === 'Beta')!
const routes = Object.values(
  Template.fromStack(new QboServiceStack(new cdk.App(), 'OpenApiStack', { stage })).findResources(
    'AWS::ApiGatewayV2::Route',
  ),
).map(
  (r) => r.Properties as { RouteKey: string; AuthorizationType: string; AuthorizerId?: unknown },
)

describe('docs/openapi.yaml', () => {
  test('is OpenAPI 3.1 with global bearer security', () => {
    expect(spec.openapi).toMatch(/^3\.1\./)
    expect(spec.security).toEqual([{ bearerAuth: [] }])
  })

  test('documents exactly the routes deployed by the stack', () => {
    const deployed = routes.map((r) => r.RouteKey).sort()
    expect([...specOperations.keys()].sort()).toEqual(deployed)
  })

  test('every $ref resolves and every properties entry is an object', () => {
    const refs: string[] = []
    const badProps: string[] = []
    const walk = (node: unknown, where: string): void => {
      if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${where}/${i}`))
      if (node === null || typeof node !== 'object') return
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (k === '$ref' && typeof v === 'string') refs.push(v)
        if (k === 'properties' && v !== null && typeof v === 'object' && !Array.isArray(v)) {
          for (const [pk, pv] of Object.entries(v as Record<string, unknown>)) {
            if (pv === null || typeof pv !== 'object' || Array.isArray(pv)) {
              badProps.push(`${where}/properties/${pk}`)
            }
          }
        }
        walk(v, `${where}/${k}`)
      }
    }
    walk(spec, '#')
    const unresolved = refs.filter((ref) => {
      if (!ref.startsWith('#/')) return true
      let cur: unknown = spec
      for (const seg of ref.slice(2).split('/')) {
        const key = seg.replace(/~1/g, '/').replace(/~0/g, '~')
        if (cur === null || typeof cur !== 'object' || !(key in (cur as object))) return true
        cur = (cur as Record<string, unknown>)[key]
      }
      return false
    })
    expect(refs.length).toBeGreaterThan(0)
    expect(unresolved).toEqual([])
    expect(badProps).toEqual([])
  })

  test('every operation has a unique operationId', () => {
    const ids = [...specOperations.values()].map((o) => o.operationId)
    expect(ids.every(Boolean)).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('exactly the three Intuit browser routes are open, in the spec and the template', () => {
    const specOpen = [...specOperations.entries()]
      .filter(([, op]) => Array.isArray(op.security) && op.security.length === 0)
      .map(([key]) => key)
      .sort()
    expect(specOpen).toEqual([...OPEN_ROUTES].sort())

    const templateOpen = routes
      .filter((r) => r.AuthorizerId === undefined && r.AuthorizationType === 'NONE')
      .map((r) => r.RouteKey)
      .sort()
    expect(templateOpen).toEqual([...OPEN_ROUTES].sort())
  })
})
