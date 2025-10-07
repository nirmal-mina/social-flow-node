# 🎯 Quick Start Guide

## 🚀 Get Started in 5 Minutes

### 1. Install Dependencies

```powershell
# Install pnpm globally (if not installed)
npm install -g pnpm

# Install project dependencies
pnpm install
```

### 2. Configure AWS Credentials

```powershell
# Configure AWS CLI
aws configure

# Set up Amplify CLI
amplify configure
```

### 3. Initialize Amplify Backend

```powershell
# Initialize Amplify
amplify init

# Select environment: dev
# Default editor: Visual Studio Code
# AWS Profile: default

# Add authentication
amplify add auth
# Select: Default configuration with Social Provider
# Select: Email
# Select: Yes (MFA optional)

# Add GraphQL API
amplify add api
# Select: GraphQL
# API name: socialflow
# Authorization: Amazon Cognito User Pool
# Schema: Use provided schema

# Add S3 storage
amplify add storage
# Select: Content
# Resource name: socialflowUploads

# Push to create resources
amplify push --yes
```

### 4. Set Up Environment Variables

```powershell
# Copy example env file
copy .env.example .env

# Edit .env with your values from Amplify
# After amplify push, run:
amplify status

# Copy the outputs to .env
```

### 5. Bootstrap CDK (First Time)

```powershell
# Get your AWS account ID
$accountId = aws sts get-caller-identity --query Account --output text

# Bootstrap CDK
cdk bootstrap aws://$accountId/us-east-1
```

### 6. Deploy CDK Stacks

```powershell
# Deploy all stacks
pnpm cdk:deploy --all

# Or deploy individually
pnpm cdk:deploy SocialFlow-Media-dev
pnpm cdk:deploy SocialFlow-Search-dev
```

### 7. Start Local Development

```powershell
# Option A: Start LocalStack for local AWS emulation
pnpm localstack:start

# Option B: Start dev server (uses real AWS)
pnpm dev:api
```

### 8. Test the Setup

```powershell
# Run tests
pnpm test

# Check types
pnpm type-check

# Lint code
pnpm lint
```

---

## 📋 Common Commands

```powershell
# Development
pnpm dev:api              # Start API server
pnpm dev:watch            # TypeScript watch mode
pnpm generate:graphql     # Generate GraphQL types

# Testing
pnpm test                 # Run all tests
pnpm test:watch           # Run tests in watch mode
pnpm test:coverage        # Generate coverage report

# Building
pnpm build                # Build TypeScript
pnpm type-check           # Check types without building

# Linting & Formatting
pnpm lint                 # Run ESLint
pnpm lint:fix             # Fix ESLint issues
pnpm format               # Format with Prettier

# AWS Amplify
amplify status            # Check backend status
amplify push              # Push changes to AWS
amplify console           # Open Amplify Console

# AWS CDK
pnpm cdk:synth            # Synthesize CloudFormation
pnpm cdk:diff             # Show diff
pnpm cdk:deploy           # Deploy stacks

# LocalStack
pnpm localstack:start     # Start LocalStack
pnpm localstack:stop      # Stop LocalStack

# Database
pnpm db:seed              # Seed database with test data
```

---

## 🔧 Troubleshooting

### Issue: Amplify CLI not configured

```powershell
amplify configure
```

### Issue: CDK bootstrap failed

```powershell
# Ensure AWS credentials are set
aws sts get-caller-identity

# Try bootstrap with explicit account
cdk bootstrap aws://ACCOUNT_ID/REGION --profile YOUR_PROFILE
```

### Issue: TypeScript errors

```powershell
# Clean build
Remove-Item -Recurse -Force dist
Remove-Item -Recurse -Force node_modules
pnpm install
pnpm build
```

### Issue: LocalStack not starting

```powershell
# Check Docker is running
docker ps

# Restart LocalStack
docker-compose down
docker-compose up -d localstack
```

---

## 📚 Next Steps

1. **Read the Architecture**: [ARCHITECTURE.md](./docs/ARCHITECTURE.md)
2. **Review API Docs**: [API.md](./docs/API.md)
3. **Check Deployment Guide**: [DEPLOYMENT.md](./docs/DEPLOYMENT.md)
4. **Explore Code**: Start with `src/domain/entities/index.ts`

---

## 🆘 Get Help

- **GitHub Issues**: [Report a bug](https://github.com/your-org/social-flow-backend/issues)
- **Documentation**: [Full docs](./README.md)
- **Original Backend**: See Python backend for feature reference

---

**Happy Coding! 🚀**
