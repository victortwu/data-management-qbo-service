# DataMgmt QBO Service

Generic QuickBooks Online API wrapper service. Provides authenticated access to QBO Purchase and Vendor APIs with automatic OAuth token management. Designed to be reusable by any consumer — expense processors, MCP servers, CLI tools.

## Architecture

- **AWS CDK** infrastructure (TypeScript)
- **API Gateway HTTP API** with JWT authorizer (shared Cognito pool)
- **4 Lambda functions**: OAuth, Purchases, Vendors, Connection
- **DynamoDB** table for OAuth token storage (single item)
- **KMS** customer-managed key for encryption

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /auth/connect | None | Redirects to Intuit OAuth consent screen |
| GET | /auth/callback | None | Handles OAuth callback, stores tokens |
| POST | /auth/refresh | JWT | Force token refresh |
| POST | /purchases | JWT | Create a QBO Purchase |
| GET | /purchases/{docNumber} | JWT | Get purchase by doc number |
| GET | /vendors | JWT | List all active QBO vendors |
| GET | /connection | JWT | Check OAuth connection health |

## Prerequisites

Before deploying, set these SSM parameters and the Secrets Manager secret:

```bash
# Intuit app credentials (from Intuit Developer Portal)
aws ssm put-parameter --name "/Beta/datamgmt-qbo/intuit-client-id" --value "YOUR_CLIENT_ID" --type String
aws ssm put-parameter --name "/Beta/datamgmt-qbo/redirect-uri" --value "https://YOUR_API_URL/auth/callback" --type String
aws ssm put-parameter --name "/Beta/datamgmt-qbo/realm-id" --value "YOUR_REALM_ID" --type String

# Intuit client secret lives in AWS Secrets Manager (KMS-encrypted, read at
# runtime by ARN — never baked into the Lambda env). The secret NAME must match
# what the stack references: "{Stage}/datamgmt-qbo/intuit-client-secret".
aws secretsmanager create-secret \
  --name "Beta/datamgmt-qbo/intuit-client-secret" \
  --secret-string "YOUR_CLIENT_SECRET"
# Then store the secret's FULL ARN in SSM (the stack references it by complete ARN
# so the IAM grant is an exact match — referencing by name yields a wildcard suffix
# that does not reliably match, causing GetSecretValue AccessDenied at runtime):
aws ssm put-parameter --name "/Beta/datamgmt-qbo/intuit-client-secret-arn" \
  --value "$(aws secretsmanager describe-secret --secret-id 'Beta/datamgmt-qbo/intuit-client-secret' --query ARN --output text)" \
  --type String
# To rotate/update the value later:
# aws secretsmanager put-secret-value \
#   --secret-id "Beta/datamgmt-qbo/intuit-client-secret" --secret-string "NEW_VALUE"

# These must already exist from DataMgmt core deployment:
# /Beta/datamgmt/user-pool-id
# /Beta/datamgmt/user-pool-client-id
# /Beta/datamgmt/machine-client-id
```

### Prod

Same parameters under `/Prod/datamgmt-qbo/*`, written to the Prod account
(`639914975031`, `us-west-2`) with the `datamgmt-prod` profile. Use the
**production** Intuit app credentials and the production company's realm ID.

```bash
P="--profile datamgmt-prod --region us-west-2"
aws ssm put-parameter $P --name "/Prod/datamgmt-qbo/intuit-client-id" --value "YOUR_PROD_CLIENT_ID" --type String
aws ssm put-parameter $P --name "/Prod/datamgmt-qbo/redirect-uri" --value "https://YOUR_PROD_API_URL/auth/callback" --type String
aws ssm put-parameter $P --name "/Prod/datamgmt-qbo/realm-id" --value "YOUR_PROD_REALM_ID" --type String

aws secretsmanager create-secret $P \
  --name "Prod/datamgmt-qbo/intuit-client-secret" \
  --secret-string "YOUR_PROD_CLIENT_SECRET"
aws ssm put-parameter $P --name "/Prod/datamgmt-qbo/intuit-client-secret-arn" \
  --value "$(aws secretsmanager describe-secret $P --secret-id 'Prod/datamgmt-qbo/intuit-client-secret' --query ARN --output text)" \
  --type String

# Must already exist from DataMgmt core deployment:
# /Prod/datamgmt/user-pool-id
# /Prod/datamgmt/user-pool-client-id
# /Prod/datamgmt/machine-client-id
```

## Deploy

```bash
npm install
npx cdk deploy Beta-DataMgmtQboServiceStack
AWS_PROFILE=datamgmt-prod npx cdk deploy Prod-DataMgmtQboServiceStack
```

## Test

```bash
npm test
```

## OAuth Flow

1. User visits `GET /auth/connect` in browser
2. Redirected to Intuit consent screen
3. After approval, Intuit redirects to `GET /auth/callback`
4. Callback exchanges code for tokens, stores in DynamoDB
5. All subsequent API calls auto-refresh tokens when expiring

## Project Structure

```
├── bin/                    # CDK app entry point
├── lib/
│   ├── stacks/            # CDK stack definitions
│   └── utils/             # CDK utilities
├── lambdas/
│   ├── shared/utils/      # Shared Lambda utilities (qboClient, respond)
│   ├── oauth/             # OAuth flow handlers
│   ├── purchases/         # QBO Purchase CRUD
│   ├── vendors/           # QBO Vendor queries
│   └── connection/        # Connection health check
├── test/                  # CDK assertion tests
└── config.ts             # Stage configuration
```

## Naming Convention

This service uses generic `datamgmt-qbo` naming to support reuse and forking:
- **Stack**: `{Stage}-DataMgmtQboServiceStack`
- **Lambdas**: `{Stage}-DataMgmt-Qbo{Purpose}`
- **KMS alias**: `datamgmt-qbo-{stage}`
- **SSM params**: `/{Stage}/datamgmt-qbo/*`

Business-specific logic (vendor rules, auto-submit decisions) belongs in a separate processor service that calls this API.
