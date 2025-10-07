#!/usr/bin/env node
/**
 * Deployment script for Social Flow backend
 * Usage: node scripts/deploy.js [environment]
 * Environments: dev, staging, prod
 */

import { execSync } from 'child_process';
import { config } from 'dotenv';
import * as readline from 'readline';

// Load environment variables
config();

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(query: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(query, resolve);
  });
}

function execute(command: string, description: string): void {
  console.log(`\n🔄 ${description}...`);
  try {
    execSync(command, { stdio: 'inherit' });
    console.log(`✅ ${description} completed`);
  } catch (error) {
    console.error(`❌ ${description} failed:`, error);
    process.exit(1);
  }
}

async function deploy(): Promise<void> {
  const environment = process.argv[2] || 'dev';

  if (!['dev', 'staging', 'prod'].includes(environment)) {
    console.error('❌ Invalid environment. Use: dev, staging, or prod');
    process.exit(1);
  }

  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║            Social Flow Backend Deployment                 ║
║                                                           ║
║  Environment: ${environment.toUpperCase().padEnd(42)} ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);

  // Confirmation for production
  if (environment === 'prod') {
    const confirm = await question(
      '⚠️  You are about to deploy to PRODUCTION. Are you sure? (yes/no): ',
    );
    if (confirm.toLowerCase() !== 'yes') {
      console.log('Deployment cancelled.');
      rl.close();
      return;
    }
  }

  console.log('\n🚀 Starting deployment process...\n');

  // Step 1: Install dependencies
  execute('pnpm install --frozen-lockfile', 'Installing dependencies');

  // Step 2: Run linter
  execute('pnpm lint', 'Running linter');

  // Step 3: Type check
  execute('pnpm type-check', 'Type checking');

  // Step 4: Run tests
  execute('pnpm test', 'Running tests');

  // Step 5: Build TypeScript
  execute('pnpm build', 'Building TypeScript');

  // Step 6: Switch Amplify environment
  execute(`amplify env checkout ${environment}`, `Switching to ${environment} environment`);

  // Step 7: Deploy Amplify backend
  execute('amplify push --yes', 'Deploying Amplify backend');

  // Step 8: Deploy CDK stacks
  execute(
    `pnpm cdk deploy --all --require-approval never --context environment=${environment}`,
    'Deploying CDK infrastructure',
  );

  // Step 9: Generate GraphQL types
  execute('pnpm generate:graphql', 'Generating GraphQL types');

  // Step 10: CloudFront invalidation (prod only)
  if (environment === 'prod' && process.env['CLOUDFRONT_DISTRIBUTION_ID']) {
    execute(
      `aws cloudfront create-invalidation --distribution-id ${process.env['CLOUDFRONT_DISTRIBUTION_ID']} --paths "/*"`,
      'Invalidating CloudFront cache',
    );
  }

  // Step 11: Run post-deployment tests
  execute('pnpm test:integration', 'Running integration tests');

  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║         ✅ Deployment completed successfully!             ║
║                                                           ║
║  Environment: ${environment.toUpperCase().padEnd(42)} ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝

📊 Next steps:
  • Check Amplify Console: https://console.aws.amazon.com/amplify
  • Monitor CloudWatch Logs: https://console.aws.amazon.com/cloudwatch
  • View X-Ray Traces: https://console.aws.amazon.com/xray

🎉 Your backend is now live!
  `);

  rl.close();
}

// Run deployment
deploy().catch((error) => {
  console.error('Deployment failed:', error);
  rl.close();
  process.exit(1);
});
