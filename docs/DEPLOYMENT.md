# Deployment Guide

This guide covers deploying Social Flow to AWS using the CI/CD pipeline and manual deployment options.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Initial Setup](#initial-setup)
- [CI/CD Deployment](#cicd-deployment)
- [Manual Deployment](#manual-deployment)
- [Environment Configuration](#environment-configuration)
- [Database Migrations](#database-migrations)
- [Monitoring](#monitoring)
- [Rollback Procedures](#rollback-procedures)
- [Troubleshooting](#troubleshooting)

## Prerequisites

### Required Tools

```bash
# Node.js 20.x
node --version  # v20.x.x

# pnpm package manager
npm install -g pnpm
pnpm --version  # 8.x.x

# AWS CLI
aws --version  # aws-cli/2.x.x

# AWS CDK
npm install -g aws-cdk
cdk --version  # 2.x.x

# Docker (for local development)
docker --version
```

### AWS Account Setup

1. **Create AWS Account**
   - Sign up at https://aws.amazon.com
   - Set up billing alerts
   - Enable MFA on root account

2. **Create IAM User**
   ```bash
   # Create user with admin access (for deployment)
   aws iam create-user --user-name socialflow-deployer
   
   # Attach admin policy
   aws iam attach-user-policy \
     --user-name socialflow-deployer \
     --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
   
   # Create access key
   aws iam create-access-key --user-name socialflow-deployer
   ```

3. **Configure AWS CLI**
   ```bash
   aws configure
   # AWS Access Key ID: [your-key]
   # AWS Secret Access Key: [your-secret]
   # Default region: us-east-1
   # Default output format: json
   ```

### GitHub Setup

1. **Repository Secrets**
   
   Go to GitHub repo → Settings → Secrets → Actions:
   
   ```
   AWS_ACCESS_KEY_ID: [your-key]
   AWS_SECRET_ACCESS_KEY: [your-secret]
   AWS_REGION: us-east-1
   NPM_TOKEN: [npm-token]  # For publishing
   CODECOV_TOKEN: [codecov-token]  # For coverage
   ```

2. **Environment Configuration**
   
   Go to Settings → Environments:
   
   **Staging Environment:**
   - No protection rules
   - Automatically deploys from `main` branch
   
   **Production Environment:**
   - Required reviewers: 2
   - Only deploy from tags matching `v*`
   - Deployment branches: `main` only

## Initial Setup

### 1. Clone Repository

```bash
git clone https://github.com/your-org/social-flow-node-backend.git
cd social-flow-node-backend
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Environment Variables

Create `.env` file:

```bash
# AWS Configuration
AWS_REGION=us-east-1
AWS_ACCOUNT_ID=123456789012

# Application
NODE_ENV=development
PORT=4000
LOG_LEVEL=debug

# Database
DYNAMODB_TABLE_NAME=SocialFlow-Dev
DYNAMODB_ENDPOINT=http://localhost:8000  # For local dev

# Redis
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRY=24h

# Media
S3_BUCKET=socialflow-media-dev
CLOUDFRONT_DOMAIN=d1234567890.cloudfront.net

# External Services
STRIPE_SECRET_KEY=sk_test_...
SENDGRID_API_KEY=SG...

# Feature Flags
ENABLE_VIDEO_UPLOAD=true
ENABLE_LIVESTREAM=false
```

### 4. Bootstrap CDK

```bash
# Bootstrap CDK (once per account/region)
cdk bootstrap aws://123456789012/us-east-1

# If deploying to multiple regions
cdk bootstrap aws://123456789012/eu-west-1
cdk bootstrap aws://123456789012/ap-northeast-1
```

## CI/CD Deployment

### Automatic Deployments

The CI/CD pipeline automatically deploys:

**Staging**: Every push to `main` branch
**Production**: Git tags matching `v*.*.*`

### Trigger Production Deployment

```bash
# Create and push a tag
git tag -a v1.0.0 -m "Release version 1.0.0"
git push origin v1.0.0

# This triggers:
# 1. CI pipeline (tests, build)
# 2. CD pipeline (deploy to production)
# 3. Release workflow (changelog, GitHub release)
```

### Monitor Deployment

1. **GitHub Actions**: Watch workflow progress
   - https://github.com/your-org/social-flow-node-backend/actions

2. **CloudFormation**: Monitor stack updates
   ```bash
   aws cloudformation describe-stacks \
     --stack-name SocialFlow-Prod \
     --query 'Stacks[0].StackStatus'
   ```

3. **Logs**: View deployment logs
   ```bash
   aws cloudformation describe-stack-events \
     --stack-name SocialFlow-Prod \
     --max-items 20
   ```

## Manual Deployment

### Development Environment

```bash
# Set environment
export ENV=development

# Deploy all stacks
pnpm run deploy:dev

# Or deploy specific stack
cdk deploy SocialFlow-Dev-Database
cdk deploy SocialFlow-Dev-Api
```

### Staging Environment

```bash
# Run tests first
pnpm test

# Deploy to staging
pnpm run deploy:staging

# Run smoke tests
pnpm run smoke-test:staging
```

### Production Environment

```bash
# IMPORTANT: Always test in staging first!

# 1. Create backup
pnpm run backup:prod

# 2. Run full test suite
pnpm test
pnpm run test:e2e
pnpm run test:performance

# 3. Deploy to production
pnpm run deploy:prod

# 4. Run smoke tests
pnpm run smoke-test:prod

# 5. Monitor for 15 minutes
pnpm run monitor:prod

# 6. If issues, rollback
pnpm run rollback:prod
```

### Using Deployment Script

```bash
# Interactive deployment
pnpm run deploy

# Non-interactive deployment
node scripts/deploy.ts \
  --environment production \
  --skip-tests false \
  --run-migrations true \
  --seed-data false

# Destroy environment (dev only!)
node scripts/deploy.ts \
  --environment development \
  --destroy
```

## Environment Configuration

### Development

```yaml
Environment: development
AWS Account: dev-account (111111111111)
Region: us-east-1
Resources:
  - DynamoDB: On-demand mode
  - Lambda: 512 MB memory
  - Redis: cache.t3.micro
  - OpenSearch: t3.small.search
Cost: ~$50/month
```

### Staging

```yaml
Environment: staging
AWS Account: staging-account (222222222222)
Region: us-east-1
Resources:
  - DynamoDB: Provisioned (autoscaling)
  - Lambda: 1024 MB memory
  - Redis: cache.r6g.large
  - OpenSearch: t3.medium.search (multi-AZ)
Cost: ~$300/month
```

### Production

```yaml
Environment: production
AWS Account: prod-account (333333333333)
Regions: us-east-1 (primary), eu-west-1 (secondary)
Resources:
  - DynamoDB: Provisioned (autoscaling) + Global Tables
  - Lambda: 2048 MB memory, provisioned concurrency
  - Redis: cache.r6g.xlarge (cluster mode)
  - OpenSearch: r6g.large.search (multi-AZ, 3 nodes)
  - CloudFront: All edge locations
Cost: ~$2000/month (scales with usage)
```

## Database Migrations

### Creating a Migration

```bash
# Generate migration file
pnpm run migration:create add-user-preferences

# Edit the generated file in migrations/
# Example: migrations/20240101_add_user_preferences.ts
```

```typescript
export async function up(db: DynamoDB): Promise<void> {
  // Add GSI for user preferences
  await db.updateTable({
    TableName: 'SocialFlow',
    GlobalSecondaryIndexUpdates: [{
      Create: {
        IndexName: 'UserPreferencesIndex',
        KeySchema: [
          { AttributeName: 'PK', KeyType: 'HASH' },
          { AttributeName: 'preference', KeyType: 'RANGE' }
        ],
        Projection: { ProjectionType: 'ALL' }
      }
    }]
  });
}

export async function down(db: DynamoDB): Promise<void> {
  // Remove GSI
  await db.updateTable({
    TableName: 'SocialFlow',
    GlobalSecondaryIndexUpdates: [{
      Delete: { IndexName: 'UserPreferencesIndex' }
    }]
  });
}
```

### Running Migrations

```bash
# Check migration status
pnpm run migration:status

# Run pending migrations
pnpm run migration:up

# Rollback last migration
pnpm run migration:down

# Rollback to specific migration
pnpm run migration:down --to 20240101
```

### Migration in Deployment

Migrations run automatically during deployment:

```yaml
# In .github/workflows/cd.yml
- name: Run Migrations
  run: |
    pnpm run migration:up --environment ${{ env.ENVIRONMENT }}
```

## Monitoring

### CloudWatch Dashboards

Access dashboards:
```bash
# Open CloudWatch dashboard
aws cloudwatch get-dashboard \
  --dashboard-name SocialFlow-Production
```

**Key Metrics:**
- API response time (p50, p95, p99)
- Error rate
- Lambda invocations/errors
- DynamoDB read/write capacity
- Redis cache hit rate
- OpenSearch query latency

### Alarms

Critical alarms configured:
- API error rate > 1%
- API latency p99 > 1000ms
- Lambda errors > 10/minute
- DynamoDB throttling
- Redis memory > 80%

### Logs

```bash
# View API logs
aws logs tail /aws/lambda/SocialFlow-Prod-GraphQL --follow

# View specific log group
aws logs tail /aws/appsync/apis/[api-id] --follow

# Search logs
aws logs filter-log-events \
  --log-group-name /aws/lambda/SocialFlow-Prod-GraphQL \
  --filter-pattern "ERROR"
```

### X-Ray Tracing

```bash
# View traces
aws xray get-trace-summaries \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s)
```

## Rollback Procedures

### Automatic Rollback

The CD pipeline includes rollback capability:

```bash
# Trigger rollback workflow
gh workflow run rollback.yml \
  -f environment=production \
  -f version=v1.2.3
```

### Manual Rollback

#### Option 1: CloudFormation Rollback

```bash
# List stack updates
aws cloudformation list-stack-resources \
  --stack-name SocialFlow-Prod

# Rollback to previous version
aws cloudformation cancel-update-stack \
  --stack-name SocialFlow-Prod
```

#### Option 2: Redeploy Previous Version

```bash
# Checkout previous tag
git checkout v1.2.3

# Deploy
pnpm run deploy:prod
```

#### Option 3: Database Rollback

```bash
# Restore from backup
aws dynamodb restore-table-from-backup \
  --target-table-name SocialFlow-Prod \
  --backup-arn arn:aws:dynamodb:us-east-1:123456789012:table/SocialFlow-Prod/backup/01234567890123-4567890a
```

### Rollback Checklist

- [ ] Identify issue and confirm rollback needed
- [ ] Notify team (#incidents channel)
- [ ] Create incident ticket
- [ ] Execute rollback
- [ ] Verify service health
- [ ] Monitor for 30 minutes
- [ ] Update stakeholders
- [ ] Post-mortem meeting scheduled

## Troubleshooting

### Deployment Fails

**CloudFormation stack stuck:**
```bash
# Check stack events
aws cloudformation describe-stack-events \
  --stack-name SocialFlow-Prod

# Cancel update
aws cloudformation cancel-update-stack \
  --stack-name SocialFlow-Prod
```

**Lambda deployment package too large:**
```bash
# Use Lambda layers
cdk deploy SocialFlow-Prod-Layers --exclusively

# Verify layer
aws lambda list-layers
```

### Database Issues

**DynamoDB throttling:**
```bash
# Increase capacity temporarily
aws dynamodb update-table \
  --table-name SocialFlow-Prod \
  --provisioned-throughput ReadCapacityUnits=1000,WriteCapacityUnits=1000
```

**Migration failed:**
```bash
# Check migration status
pnpm run migration:status

# Manually rollback
pnpm run migration:down

# Fix issue and retry
pnpm run migration:up
```

### Performance Issues

**High latency:**
```bash
# Check CloudWatch metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Duration \
  --dimensions Name=FunctionName,Value=SocialFlow-Prod-GraphQL \
  --start-time $(date -u -d '1 hour ago' +%s) \
  --end-time $(date -u +%s) \
  --period 300 \
  --statistics Average,Maximum

# Check X-Ray traces
aws xray get-trace-summaries --start-time ...
```

**Cache issues:**
```bash
# Flush Redis cache
redis-cli -h socialflow-prod.cache.amazonaws.com FLUSHALL

# Check cache metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/ElastiCache \
  --metric-name CacheHits
```

### Security Issues

**Suspected breach:**
```bash
# Rotate all secrets immediately
aws secretsmanager rotate-secret \
  --secret-id SocialFlow-Prod-Secrets

# Review CloudTrail logs
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventName,AttributeValue=ConsoleLogin \
  --max-results 50
```

**Certificate expired:**
```bash
# Check certificate
aws acm describe-certificate \
  --certificate-arn arn:aws:acm:...

# Request new certificate
aws acm request-certificate \
  --domain-name api.socialflow.com
```

## Best Practices

1. **Always test in staging first**
2. **Deploy during low-traffic hours**
3. **Monitor for at least 15 minutes post-deployment**
4. **Keep backups before major changes**
5. **Document all manual changes**
6. **Use feature flags for risky features**
7. **Have rollback plan ready**
8. **Notify team before production deployment**

## Emergency Contacts

- **On-call Engineer**: #oncall Slack channel
- **AWS Support**: [Support case link]
- **DevOps Lead**: devops@socialflow.com
- **Incident Commander**: incidents@socialflow.com

## Additional Resources

- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [CloudFormation Best Practices](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/best-practices.html)
- [Internal Wiki](https://wiki.socialflow.internal/deployment)
- [Runbooks](https://wiki.socialflow.internal/runbooks)
