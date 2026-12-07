# Parsely QBO Service

A generic QuickBooks Online (QBO) adapter. It wraps the QBO Purchase, Vendor and Account APIs behind a JWT-protected HTTP API and manages the Intuit OAuth tokens, refreshing the access token automatically when it is about to expire. Any Parsely-based integration, MCP server or CLI tool can call it. Business rules (vendor rules, auto-submit decisions) belong in the calling service, not here.

- [API reference (Redoc)](api.html) and the raw [OpenAPI 3.1 file](openapi.yaml)
- Upstream: [Parsely](https://victortwu.github.io/data-management-cdk/) provides the shared Cognito user pool this service authorizes against.
- Source: [victortwu/data-management-qbo-service](https://github.com/victortwu/data-management-qbo-service)

## Architecture

- AWS CDK (TypeScript), one stack per stage: `{Stage}-DataMgmtQboServiceStack`.
- API Gateway HTTP API with a JWT authorizer on the shared Cognito pool.
- Five Lambdas: OAuth, Purchases, Vendors, Accounts, Connection.
- A DynamoDB table holding the single OAuth token set, encrypted with a customer-managed KMS key.
- The Intuit client secret lives in Secrets Manager and is read at runtime.
- One QBO company (realm) per stage. No route takes a realm or tenant parameter.

## Authentication

Every route needs a Cognito JWT (`Authorization: Bearer <token>`, user or machine client) except three browser routes used for the Intuit OAuth flow: `GET /auth/connect`, `GET /auth/callback` and `GET /auth/disconnect`.

## Connecting QuickBooks

1. Open `GET /auth/connect` in a browser.
2. You are redirected to the Intuit consent screen.
3. After approval Intuit redirects to `GET /auth/callback`, which exchanges the code for tokens and stores them.
4. Later calls refresh tokens automatically. If the refresh token is rejected the API answers `401 QBO_AUTH_EXPIRED`, and you reconnect.

## Calling the API

```bash
curl -H "Authorization: Bearer $TOKEN" \
  https://<api-id>.execute-api.<region>.amazonaws.com/connection
```

See the [API reference](api.html) for the exact routes, request bodies and error shapes.

## Deploy

Set the Intuit app credentials in SSM (`/{Stage}/datamgmt-qbo/intuit-client-id`, `redirect-uri`, `realm-id`) and the client secret in Secrets Manager, with its full ARN in SSM (`intuit-client-secret-arn`). The Parsely core stacks must already exist, because this stack reads `/{Stage}/datamgmt/user-pool-id`, `user-pool-client-id` and `machine-client-id`. The README has the exact commands.

```bash
npm install
npm test
npx cdk deploy Beta-DataMgmtQboServiceStack
```

## Naming

Resources use generic `datamgmt-qbo` names so the service can be reused or forked: Lambdas `{Stage}-DataMgmt-Qbo{Purpose}`, KMS alias `datamgmt-qbo-{stage}`, SSM parameters `/{Stage}/datamgmt-qbo/*`.
