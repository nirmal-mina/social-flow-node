import { Stack, type StackProps, Duration, RemovalPolicy, CfnOutput } from 'aws-cdk-lib';
import * as opensearch from 'aws-cdk-lib/aws-opensearchservice';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import type { Construct } from 'constructs';
import * as path from 'node:path';

export interface SearchStackProps extends StackProps {
  vpc: ec2.IVpc;
  mainTable: dynamodb.ITable;
  environment: string;
}

/**
 * CDK Stack for OpenSearch Domain and Search Indexing Pipeline
 * 
 * Resources:
 * - OpenSearch Domain (searchable posts, users, hashtags)
 * - Lambda function for DynamoDB Streams indexing
 * - IAM roles and security groups
 */
export class SearchStack extends Stack {
  public readonly searchDomain: opensearch.Domain;
  public readonly indexerFunction: lambda.Function;

  constructor(scope: Construct, id: string, props: SearchStackProps) {
    super(scope, id, props);

    // Security group for OpenSearch
    const searchSecurityGroup = new ec2.SecurityGroup(this, 'SearchSecurityGroup', {
      vpc: props.vpc,
      description: 'Security group for OpenSearch domain',
      allowAllOutbound: true,
    });

    searchSecurityGroup.addIngressRule(
      ec2.Peer.ipv4(props.vpc.vpcCidrBlock),
      ec2.Port.tcp(443),
      'Allow HTTPS from VPC',
    );

    // OpenSearch Domain
    this.searchDomain = new opensearch.Domain(this, 'SearchDomain', {
      version: opensearch.EngineVersion.OPENSEARCH_2_11,
      domainName: `socialflow-search-${props.environment}`,
      capacity: {
        dataNodes: props.environment === 'production' ? 3 : 1,
        dataNodeInstanceType: props.environment === 'production' 
          ? 'r6g.large.search'
          : 't3.small.search',
        masterNodes: props.environment === 'production' ? 3 : 0,
        masterNodeInstanceType: props.environment === 'production' 
          ? 'r6g.large.search' 
          : undefined,
      },
      ebs: {
        enabled: true,
        volumeSize: props.environment === 'production' ? 100 : 20,
        volumeType: ec2.EbsDeviceVolumeType.GP3,
      },
      vpc: props.vpc,
      vpcSubnets: [{ subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }],
      securityGroups: [searchSecurityGroup],
      zoneAwareness: {
        enabled: props.environment === 'production',
        availabilityZoneCount: props.environment === 'production' ? 3 : 1,
      },
      logging: {
        slowSearchLogEnabled: true,
        appLogEnabled: true,
        slowIndexLogEnabled: true,
      },
      enforceHttps: true,
      nodeToNodeEncryption: true,
      encryptionAtRest: {
        enabled: true,
      },
      removalPolicy: props.environment === 'production' 
        ? RemovalPolicy.RETAIN 
        : RemovalPolicy.DESTROY,
    });

    // Lambda function for search indexing from DynamoDB Streams
    this.indexerFunction = new NodejsFunction(this, 'SearchIndexerFunction', {
      entry: path.join(__dirname, '../../src/interfaces/events/search-indexer-handler.ts'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_20_X,
      timeout: Duration.minutes(5),
      memorySize: 1024,
      environment: {
        OPENSEARCH_ENDPOINT: this.searchDomain.domainEndpoint,
        OPENSEARCH_REGION: this.region,
      },
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [searchSecurityGroup],
      reservedConcurrentExecutions: 10,
    });

    // Grant OpenSearch access to indexer function
    this.searchDomain.grantIndexReadWrite('posts', this.indexerFunction);
    this.searchDomain.grantIndexReadWrite('users', this.indexerFunction);
    this.searchDomain.grantIndexReadWrite('hashtags', this.indexerFunction);

    // Add DynamoDB Stream event source
    this.indexerFunction.addEventSource(
      new lambdaEventSources.DynamoEventSource(props.mainTable, {
        startingPosition: lambda.StartingPosition.TRIM_HORIZON,
        batchSize: 100,
        maxBatchingWindow: Duration.seconds(10),
        retryAttempts: 3,
        bisectBatchOnError: true,
        filters: [
          lambda.FilterCriteria.filter({
            eventName: lambda.FilterRule.isEqual('INSERT'),
          }),
          lambda.FilterCriteria.filter({
            eventName: lambda.FilterRule.isEqual('MODIFY'),
          }),
        ],
      }),
    );

    // Outputs
    new CfnOutput(this, 'SearchDomainEndpoint', {
      value: this.searchDomain.domainEndpoint,
      description: 'OpenSearch Domain Endpoint',
      exportName: `SearchDomainEndpoint-${props.environment}`,
    });

    new CfnOutput(this, 'SearchDomainArn', {
      value: this.searchDomain.domainArn,
      description: 'OpenSearch Domain ARN',
    });

    new CfnOutput(this, 'IndexerFunctionArn', {
      value: this.indexerFunction.functionArn,
      description: 'Search Indexer Lambda Function ARN',
    });
  }
}
