// Minimal config shim for .js imports used during tests. This avoids importing
// the TypeScript config module which can create circular resolution problems
// when tests import .js paths. Values are intentionally simple defaults suitable
// for unit tests.

export const config = {
	nodeEnv: process.env['NODE_ENV'] || 'test',
	region: process.env['REGION'] || 'us-east-1',
	logLevel: process.env['LOG_LEVEL'] || 'info',
	auth: {
		jwtSecret: process.env['JWT_SECRET'] || 'test-jwt-secret-please-change-in-production',
		jwtRefreshSecret: process.env['JWT_REFRESH_SECRET'] || 'test-refresh-secret-please-change-in-production',
		jwtAccessTokenTtl: Number(process.env['JWT_ACCESS_TOKEN_TTL']) || 900,
		jwtRefreshTokenTtl: Number(process.env['JWT_REFRESH_TOKEN_TTL']) || 2592000,
	},
	cognito: {
		userPoolId: process.env['COGNITO_USER_POOL_ID'] || 'us-east-1_test',
		clientId: process.env['COGNITO_CLIENT_ID'] || 'test-client',
		identityPoolId: process.env['COGNITO_IDENTITY_POOL_ID'] || 'test-identity',
	},
	dynamodb: {
		tableMain: process.env['DYNAMODB_TABLE_MAIN'] || 'SocialFlow-Main-dev',
		tableTimelines: process.env['DYNAMODB_TABLE_TIMELINES'] || 'SocialFlow-Timelines-dev',
		gsi1Name: process.env['DYNAMODB_GSI1_NAME'] || 'GSI1',
		gsi2Name: process.env['DYNAMODB_GSI2_NAME'] || 'GSI2',
		gsi3Name: process.env['DYNAMODB_GSI3_NAME'] || 'GSI3',
			tables: {
				main: process.env['DYNAMODB_TABLE_MAIN'] || 'SocialFlow-Main-dev',
				timelines: process.env['DYNAMODB_TABLE_TIMELINES'] || 'SocialFlow-Timelines-dev',
				gsi1: process.env['DYNAMODB_GSI1_NAME'] || 'GSI1',
				gsi2: process.env['DYNAMODB_GSI2_NAME'] || 'GSI2',
				gsi3: process.env['DYNAMODB_GSI3_NAME'] || 'GSI3',
			},
	},
		redis: {
			endpoint: process.env['REDIS_ENDPOINT'] || 'localhost:6379',
			password: process.env['REDIS_PASSWORD'] || undefined,
			tlsEnabled: process.env['REDIS_TLS_ENABLED'] === 'true',
			cacheTtl: Number(process.env['REDIS_CACHE_TTL']) || 900,
		},
	// minimal aws compat
	aws: {
		region: process.env['AWS_REGION'] || 'us-east-1',
		accessKeyId: process.env['AWS_ACCESS_KEY_ID'] || 'test',
		secretAccessKey: process.env['AWS_SECRET_ACCESS_KEY'] || 'test',
		s3: { buckets: { media: process.env['S3_MEDIA_BUCKET'] || 'socialflow-media-bucket' } },
	},
};

export const compat = {
	dynamodb: {
		tables: {
			main: config.dynamodb.tableMain,
			timelines: config.dynamodb.tableTimelines,
			gsi1: config.dynamodb.gsi1Name,
			gsi2: config.dynamodb.gsi2Name,
			gsi3: config.dynamodb.gsi3Name,
		},
	},
};

export default config;
