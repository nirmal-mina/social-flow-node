# Deployment Guide - Complete Reference

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Environment Setup](#environment-setup)
4. [Local Development](#local-development)
5. [AWS Setup](#aws-setup)
6. [Deployment Steps](#deployment-steps)
7. [Environment-Specific Deployment](#environment-specific-deployment)
8. [CI/CD Deployment](#cicd-deployment)
9. [Database Migrations](#database-migrations)
10. [Monitoring & Verification](#monitoring--verification)
11. [Rollback Procedures](#rollback-procedures)
12. [Troubleshooting](#troubleshooting)

---

## Overview

Social Flow uses a multi-environment deployment strategy with automated CI/CD pipelines:

```
Environments:
├── Development (dev)     - Local development + AWS dev environment
├── Staging (staging)     - Pre-production testing
└── Production (prod)     - Live production environment
```

### Deployment Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                    CODE REPOSITORY (GitHub)                       │
└────────────────────────────┬─────────────────────────────────────┘
                             │
                             │ Push/PR
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│                    GITHUB ACTIONS CI/CD                           │
│                                                                   │
│  ┌───────────┐  ┌────────────┐  ┌──────────┐  ┌──────────────┐ │
│  │   Lint    │→ │    Test    │→ │  Build   │→ │    Deploy    │ │
│  │  & Format │  │  (272+)    │  │TypeScript│  │   to AWS     │ │
│  └───────────┘  └────────────┘  └──────────┘  └──────────────┘ │
│                                                                   │
└────────────────────────────┬─────────────────────────────────────┘
                             │
                             │ Deploy
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│                          AWS CLOUD                                │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                  AWS AMPLIFY CLI                             │ │
│  │  (GraphQL API, Auth, Storage, Functions)                    │ │
│  └─────────────────────────────────────────────────────────────┘ │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                      AWS CDK                                 │ │
│  │  (Custom Infrastructure: MediaConvert, IVS, OpenSearch, etc)│ │
│  └─────────────────────────────────────────────────────────────┘ │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

### Required Tools

#### 1. Node.js & pnpm

```powershell
# Check versions
node --version   # Should be v20.x.x or higher
pnpm --version   # Should be 8.x.x or higher

# Install pnpm if not installed
npm install -g pnpm@8.15.0
```

#### 2. AWS CLI

```powershell
# Install AWS CLI v2 (Windows)
# Download from: https://awscli.amazonaws.com/AWSCLIV2.msi

# Verify installation
aws --version   # Should be aws-cli/2.x.x

# Configure AWS CLI
aws configure
# AWS Access Key ID: [your-access-key]
# AWS Secret Access Key: [your-secret-key]
# Default region: us-east-1
# Default output format: json
```

#### 3. AWS Amplify CLI

```powershell
# Install Amplify CLI
npm install -g @aws-amplify/cli@latest

# Verify installation
amplify --version   # Should be 12.x.x or higher

# Configure Amplify
amplify configure
```

#### 4. AWS CDK

```powershell
# Install CDK CLI
npm install -g aws-cdk@latest

# Verify installation
cdk --version   # Should be 2.120.x or higher
```

#### 5. Docker (for local development)

```powershell
# Download Docker Desktop for Windows
# https://www.docker.com/products/docker-desktop

# Verify installation
docker --version
docker-compose --version
```

#### 6. Git

```powershell
# Verify Git installation
git --version
```

---

## Environment Setup

### 1. Clone Repository

```powershell
# Clone the repository
git clone https://github.com/your-org/social-flow-node-backend.git
cd social-flow-node-backend

# Install dependencies
pnpm install
```

### 2. Environment Variables

#### Create Environment Files

```powershell
# Copy example environment file
cp .env.example .env

# Create environment-specific files
cp .env.example .env.development
cp .env.example .env.staging
cp .env.example .env.production
```

#### Configure .env File

```env
# .env (Development)
NODE_ENV=development
REGION=us-east-1
LOG_LEVEL=debug

# AWS Configuration (populated after Amplify init)
AWS_ACCOUNT_ID=123456789012
AWS_REGION=us-east-1

# Cognito (populated after Amplify push)
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
COGNITO_CLIENT_ID=XXXXXXXXXXXXXXXXXXXXXXXXXX
COGNITO_IDENTITY_POOL_ID=us-east-1:XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX

# DynamoDB
DYNAMODB_TABLE_MAIN=SocialFlow-Main-dev
DYNAMODB_ENDPOINT=http://localhost:8000  # Local dev only

# S3 Buckets
S3_BUCKET_UPLOADS=socialflow-uploads-dev
S3_BUCKET_TRANSCODED=socialflow-transcoded-dev
S3_BUCKET_THUMBNAILS=socialflow-thumbnails-dev

# Redis (ElastiCache)
REDIS_HOST=localhost  # Local dev
REDIS_PORT=6379
REDIS_PASSWORD=  # Empty for local

# OpenSearch
OPENSEARCH_ENDPOINT=https://search-socialflow-dev-XXXX.us-east-1.es.amazonaws.com
OPENSEARCH_USERNAME=admin
OPENSEARCH_PASSWORD=  # Set in Secrets Manager

# API Endpoints
GRAPHQL_ENDPOINT=https://XXXXXXXXXXXXX.appsync-api.us-east-1.amazonaws.com/graphql
REST_API_ENDPOINT=https://XXXXXXXXXX.execute-api.us-east-1.amazonaws.com/dev

# Feature Flags
ENABLE_LIVE_STREAMING=true
ENABLE_AI_MODERATION=true
ENABLE_PERSONALIZATION=true
ENABLE_ANALYTICS=true

# Third-Party Services
STRIPE_SECRET_KEY=sk_test_XXXXXXXXXXXXXXXXXXXX
STRIPE_WEBHOOK_SECRET=whsec_XXXXXXXXXXXXXXXXXXXX

# Security
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-in-production
JWT_ACCESS_TOKEN_TTL=900  # 15 minutes
JWT_REFRESH_TOKEN_TTL=2592000  # 30 days

# Observability
CLOUDWATCH_LOG_GROUP=/aws/lambda/socialflow-dev
XRAY_ENABLED=true
```

---

## Local Development

### Start Local Services

```powershell
# Start LocalStack, DynamoDB, Redis, OpenSearch
docker-compose up -d

# Verify services are running
docker-compose ps

# View logs
docker-compose logs -f

# Check individual services
docker-compose logs localstack
docker-compose logs dynamodb-local
docker-compose logs redis
docker-compose logs opensearch
```

### Initialize Local Database

```powershell
# Create DynamoDB tables locally
pnpm run db:create:local

# Seed test data
pnpm run db:seed

# Verify tables were created
aws dynamodb list-tables --endpoint-url http://localhost:8000
```

### Start Development Server

```powershell
# Start API server with hot reload
pnpm run dev:api

# Or start in watch mode
pnpm run dev:watch

# Server will be available at:
# - REST API: http://localhost:4000
# - GraphQL: http://localhost:4000/graphql
```

### Run Tests Locally

```powershell
# Run all tests
pnpm test

# Run with coverage
pnpm test:coverage

# Run in watch mode
pnpm test:watch
```

---

## AWS Setup

### 1. Create AWS Account

1. Sign up at https://aws.amazon.com
2. Set up billing alerts
3. Enable MFA on root account
4. Create IAM admin user for deployment

### 2. Configure IAM User

```powershell
# Create deployment user
aws iam create-user --user-name socialflow-deployer

# Attach policies
aws iam attach-user-policy `
  --user-name socialflow-deployer `
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess

# Create access key
aws iam create-access-key --user-name socialflow-deployer

# Save the credentials!
# Access Key ID: AKIAXXXXXXXXXXXXXXXX
# Secret Access Key: XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

### 3. Bootstrap CDK (First Time Only)

```powershell
# Bootstrap CDK for your account/region
cdk bootstrap aws://ACCOUNT-ID/us-east-1

# For multiple regions
cdk bootstrap aws://ACCOUNT-ID/us-east-1
cdk bootstrap aws://ACCOUNT-ID/eu-west-1
cdk bootstrap aws://ACCOUNT-ID/ap-southeast-1
```

### 4. Configure Amplify

```powershell
# Initialize Amplify (interactive)
amplify init

# Choose options:
# - Enter a name for the project: socialflow
# - Enter a name for the environment: dev
# - Choose your default editor: Visual Studio Code
# - Choose the type of app: javascript
# - What javascript framework: none
# - Source directory path: src
# - Distribution directory path: dist
# - Build command: pnpm build
# - Start command: pnpm start
# - Select AWS Profile: default (or your profile name)
```

### 5. Add Amplify Categories

#### Authentication (Cognito)

```powershell
amplify add auth

# Configuration:
# - Do you want to use the default authentication and security configuration? Default configuration
# - How do you want users to be able to sign in? Username
# - Do you want to configure advanced settings? Yes, I want to make some additional changes
# - What attributes are required for signing up? Email
# - Do you want to enable any of the following capabilities? Email verification, MFA
```

#### GraphQL API (AppSync)

```powershell
amplify add api

# Configuration:
# - Select from one of the below mentioned services: GraphQL
# - Here is the GraphQL API that we will create: socialflow
# - Choose a schema template: Single object with fields
# - Do you want to edit the schema now? Yes

# Edit amplify/backend/api/socialflow/schema.graphql
# (Use the schema from src/interfaces/graphql/schema.graphql)
```

#### Storage (S3)

```powershell
amplify add storage

# Configuration:
# - Select from one of the below mentioned services: Content (Images, audio, video, etc.)
# - Provide a friendly name: socialflowstorage
# - Provide bucket name: socialflow-uploads-dev
# - Who should have access? Auth users only
# - What kind of access do you want? create/update, read, delete
```

### 6. Push Amplify Backend

```powershell
# Deploy Amplify resources
amplify push

# Or with auto-confirmation
amplify push --yes

# This will create:
# - Cognito User Pool
# - Cognito Identity Pool
# - AppSync GraphQL API
# - S3 Buckets
# - IAM Roles and Policies
```

---

## Deployment Steps

### Development Environment

#### Step 1: Build the Application

```powershell
# Clean previous build
Remove-Item -Recurse -Force dist -ErrorAction SilentlyContinue

# Run TypeScript compilation
pnpm run build

# Verify build output
ls dist
```

#### Step 2: Run Tests

```powershell
# Run all tests
pnpm test

# Run integration tests
pnpm test:integration

# Generate coverage
pnpm test:coverage
```

#### Step 3: Deploy Amplify Backend

```powershell
# Check current environment
amplify env list

# Switch to dev environment (if needed)
amplify env checkout dev

# Deploy Amplify resources
amplify push --yes

# View deployment status
amplify status
```

#### Step 4: Deploy CDK Stacks

```powershell
# Synthesize CDK stacks (preview)
pnpm run cdk:synth

# View differences
pnpm run cdk:diff

# Deploy all stacks
pnpm run cdk:deploy

# Or deploy specific stack
cdk deploy MediaStack
cdk deploy SearchStack
cdk deploy PersonalizationStack
cdk deploy MonitoringStack
```

#### Step 5: Verify Deployment

```powershell
# Check Amplify status
amplify status

# Check CDK stacks
cdk list

# Test GraphQL endpoint
curl -X POST `
  -H "Content-Type: application/json" `
  -d '{"query":"query { __typename }"}' `
  $env:GRAPHQL_ENDPOINT

# Test REST API health
curl $env:REST_API_ENDPOINT/health
```

#### Step 6: Seed Data (Optional)

```powershell
# Run seed script
pnpm run seed

# Or with specific data
pnpm run db:seed
```

---

## Environment-Specific Deployment

### Staging Environment

```powershell
# Create staging environment
amplify env add staging

# Configuration:
# - Enter a name for the environment: staging
# - Select AWS profile: default

# Switch to staging
amplify env checkout staging

# Deploy to staging
amplify push --yes
pnpm run cdk:deploy --all

# Update environment variables
# Edit .env.staging with staging-specific values

# Run staging tests
NODE_ENV=staging pnpm test:integration
```

### Production Environment

```powershell
# Create production environment
amplify env add prod

# Configuration:
# - Enter a name for the environment: prod
# - Select AWS profile: production (recommended separate profile)

# Switch to production
amplify env checkout prod

# Deploy to production (with confirmation)
amplify push

# Deploy CDK stacks
pnpm run cdk:deploy --all --require-approval always

# IMPORTANT: Update production environment variables
# Edit .env.production with production values
# Update Secrets Manager with production secrets

# Verify production deployment
amplify status
cdk list

# Run smoke tests
NODE_ENV=production pnpm test:e2e:smoke
```

---

## CI/CD Deployment

### GitHub Actions Setup

#### 1. Configure Repository Secrets

Go to GitHub Repository → Settings → Secrets → Actions

Add the following secrets:

```
AWS_ACCESS_KEY_ID: AKIAXXXXXXXXXXXXXXXX
AWS_SECRET_ACCESS_KEY: XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
AWS_REGION: us-east-1
NPM_TOKEN: (if publishing packages)
CODECOV_TOKEN: (for coverage reports)
SLACK_WEBHOOK_URL: (for notifications)
```

#### 2. Workflow Files

The repository includes three workflows:

##### `.github/workflows/test.yml` - CI Testing

```yaml
# Runs on: Every push and PR
# Jobs:
#   - Lint and format check
#   - Unit tests
#   - Integration tests
#   - E2E tests
#   - Coverage report
#   - Security scan
```

##### `.github/workflows/deploy-staging.yml` - Staging Deployment

```yaml
# Runs on: Push to main branch
# Jobs:
#   - Build application
#   - Run tests
#   - Deploy to staging environment
#   - Run smoke tests
```

##### `.github/workflows/deploy-production.yml` - Production Deployment

```yaml
# Runs on: Tag push (v*)
# Jobs:
#   - Build application
#   - Run full test suite
#   - Deploy to production
#   - Run smoke tests
#   - Create GitHub release
```

#### 3. Trigger Deployments

```powershell
# Deploy to Staging (automatic on push to main)
git push origin main

# Deploy to Production (manual tag)
git tag -a v1.0.0 -m "Release version 1.0.0"
git push origin v1.0.0

# Or create release via GitHub UI
```

---

## Database Migrations

### DynamoDB Schema Updates

DynamoDB is schemaless, but we manage table structure through code:

```powershell
# Add new GSI
cdk deploy --hotswap  # For development (fast)
cdk deploy           # For production (safe)

# Update table capacity
# Edit infrastructure/stacks/* and redeploy

# Backup table before major changes
aws dynamodb create-backup `
  --table-name SocialFlow-Main-prod `
  --backup-name SocialFlow-Main-backup-$(Get-Date -Format 'yyyyMMdd')
```

### Data Migrations

```powershell
# Create migration script
# scripts/migrations/001-add-user-field.ts

# Run migration
tsx scripts/migrations/001-add-user-field.ts

# Verify migration
pnpm run db:verify
```

---

## Monitoring & Verification

### Post-Deployment Checks

```powershell
# 1. Check all services are healthy
curl https://api.socialflow.com/health

# 2. Test GraphQL endpoint
curl -X POST `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer $ACCESS_TOKEN" `
  -d '{"query":"query { me { id username } }"}' `
  https://graphql.socialflow.com/graphql

# 3. Check CloudWatch logs
aws logs tail /aws/lambda/socialflow-prod --follow

# 4. Check CloudWatch metrics
aws cloudwatch get-metric-statistics `
  --namespace AWS/Lambda `
  --metric-name Invocations `
  --dimensions Name=FunctionName,Value=socialflow-prod-api `
  --start-time (Get-Date).AddHours(-1) `
  --end-time (Get-Date) `
  --period 300 `
  --statistics Sum

# 5. Check X-Ray traces
# Visit: https://console.aws.amazon.com/xray/home

# 6. Run smoke tests
pnpm test:e2e:smoke
```

### CloudWatch Dashboards

Access pre-configured dashboards:

1. **API Performance Dashboard**
   - Request count, latency, errors
   - By endpoint and status code

2. **Database Performance Dashboard**
   - DynamoDB read/write capacity
   - Throttled requests
   - Query latency

3. **Media Processing Dashboard**
   - MediaConvert jobs status
   - Transcoding duration
   - Success/failure rates

4. **Business Metrics Dashboard**
   - Active users
   - Posts/videos created
   - Engagement metrics

---

## Rollback Procedures

### Rollback Amplify Changes

```powershell
# View deployment history
amplify env get --name prod

# Rollback to previous version
# Note: Amplify doesn't support direct rollback
# You need to revert code and redeploy

# 1. Revert code
git revert HEAD
git push origin main

# 2. Redeploy
amplify push --yes
```

### Rollback CDK Changes

```powershell
# CDK doesn't support rollback, but you can:

# 1. Revert code changes
git log --oneline  # Find previous commit
git revert <commit-hash>

# 2. Redeploy previous state
pnpm run cdk:deploy --all

# Or use CloudFormation console to rollback specific stack
```

### Emergency Rollback

```powershell
# 1. Switch to previous environment tag
git checkout v1.0.0

# 2. Build and deploy
pnpm install
pnpm run build
amplify push --yes
pnpm run cdk:deploy --all

# 3. Verify rollback
pnpm test:e2e:smoke
```

### Database Rollback

```powershell
# Restore from backup
aws dynamodb restore-table-from-backup `
  --target-table-name SocialFlow-Main-prod-restored `
  --backup-arn arn:aws:dynamodb:us-east-1:123456789012:table/SocialFlow-Main-prod/backup/01234567890123-12345678

# Point application to restored table
# Update environment variables and redeploy
```

---

## Troubleshooting

### Common Issues

#### Issue: Amplify Push Fails

```powershell
# Clear Amplify cache
Remove-Item -Recurse -Force amplify/.config
amplify init

# Reinitialize
amplify pull

# Try push again
amplify push --yes
```

#### Issue: CDK Deploy Fails

```powershell
# Check CloudFormation events
aws cloudformation describe-stack-events `
  --stack-name MediaStack

# View detailed error
cdk deploy --verbose

# Force deployment with changes
cdk deploy --force

# Destroy and recreate (CAUTION: data loss)
cdk destroy MediaStack
cdk deploy MediaStack
```

#### Issue: Lambda Function Timeout

```powershell
# Increase timeout in CDK stack
# Edit infrastructure/stacks/*.ts
# Change timeout from Duration.seconds(30) to Duration.seconds(60)

# Redeploy
cdk deploy
```

#### Issue: DynamoDB Throttling

```powershell
# Check metrics
aws cloudwatch get-metric-statistics `
  --namespace AWS/DynamoDB `
  --metric-name UserErrors `
  --dimensions Name=TableName,Value=SocialFlow-Main-prod

# Increase capacity (temporary)
aws dynamodb update-table `
  --table-name SocialFlow-Main-prod `
  --provisioned-throughput ReadCapacityUnits=100,WriteCapacityUnits=100

# Or enable auto-scaling (permanent)
# Update CDK stack with auto-scaling configuration
```

#### Issue: GraphQL Resolver Errors

```powershell
# Check AppSync logs
aws logs tail /aws/appsync/apis/XXXXXXXXXXXXXXXXXXXXXXXX --follow

# Test resolver in console
# Visit: https://console.aws.amazon.com/appsync/home
# Go to Queries tab and test

# Update resolver and redeploy
amplify push --yes
```

#### Issue: S3 Upload Fails

```powershell
# Check S3 bucket policy
aws s3api get-bucket-policy --bucket socialflow-uploads-prod

# Check CORS configuration
aws s3api get-bucket-cors --bucket socialflow-uploads-prod

# Update CORS if needed
aws s3api put-bucket-cors `
  --bucket socialflow-uploads-prod `
  --cors-configuration file://cors.json
```

### Debugging Tools

```powershell
# Enable debug logging
$env:DEBUG="*"
pnpm run dev:api

# Check AWS credentials
aws sts get-caller-identity

# Test Cognito authentication
aws cognito-idp admin-get-user `
  --user-pool-id us-east-1_XXXXXXXXX `
  --username testuser

# Check DynamoDB table
aws dynamodb describe-table `
  --table-name SocialFlow-Main-prod

# View Lambda logs
aws logs tail /aws/lambda/socialflow-prod-api --follow

# Check X-Ray traces
# Visit: https://console.aws.amazon.com/xray/home
```

---

## Deployment Checklist

### Pre-Deployment

- [ ] All tests passing locally
- [ ] Code reviewed and approved
- [ ] Environment variables updated
- [ ] Database migrations prepared
- [ ] Feature flags configured
- [ ] Third-party API keys verified
- [ ] Backup of production data taken

### Deployment

- [ ] Build successful
- [ ] Amplify push successful
- [ ] CDK deploy successful
- [ ] Health checks passing
- [ ] Smoke tests passing
- [ ] No errors in CloudWatch logs
- [ ] Metrics look normal

### Post-Deployment

- [ ] Monitor CloudWatch dashboards (15 minutes)
- [ ] Check error rates
- [ ] Verify key user flows work
- [ ] Send deployment notification
- [ ] Update documentation if needed
- [ ] Create git tag for release

---

## Useful Commands Reference

```powershell
# Amplify Commands
amplify status                  # View current backend status
amplify env list                # List all environments
amplify env checkout dev        # Switch environment
amplify console                 # Open Amplify console
amplify push --yes              # Deploy without prompts
amplify pull                    # Pull backend changes

# CDK Commands
cdk list                        # List all stacks
cdk synth                       # Synthesize CloudFormation
cdk diff                        # Show differences
cdk deploy --all                # Deploy all stacks
cdk deploy StackName            # Deploy specific stack
cdk destroy                     # Delete stack
cdk watch                       # Watch mode (auto-deploy)

# AWS CLI Commands
aws configure                   # Configure AWS credentials
aws sts get-caller-identity     # Check current identity
aws cloudformation list-stacks  # List CloudFormation stacks
aws s3 ls                       # List S3 buckets
aws lambda list-functions       # List Lambda functions
aws dynamodb list-tables        # List DynamoDB tables

# Build & Test
pnpm install                    # Install dependencies
pnpm run build                  # Build application
pnpm test                       # Run tests
pnpm test:coverage              # Generate coverage
pnpm lint                       # Run linter
pnpm format                     # Format code

# Docker
docker-compose up -d            # Start services
docker-compose down             # Stop services
docker-compose ps               # List services
docker-compose logs -f          # View logs
```

---

## Additional Resources

- [AWS Amplify Documentation](https://docs.amplify.aws/)
- [AWS CDK Documentation](https://docs.aws.amazon.com/cdk/)
- [AWS CLI Reference](https://docs.aws.amazon.com/cli/)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Testing Guide](./TESTING_COMMANDS.md)
- [Security Guide](./SECURITY.md)
- [API Documentation](./GRAPHQL_API.md)
