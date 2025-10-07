/**
 * Amazon Comprehend Service
 * 
 * Provides advanced NLP capabilities:
 * - Sentiment analysis
 * - Entity recognition (people, places, organizations)
 * - Key phrase extraction
 * - Language detection
 * - PII detection
 * - Toxicity detection
 * - Topic modeling
 * - Syntax analysis
 */

import {
  ComprehendClient,
  DetectSentimentCommand,
  DetectEntitiesCommand,
  DetectKeyPhrasesCommand,
  DetectDominantLanguageCommand,
  DetectPiiEntitiesCommand,
  DetectToxicContentCommand,
  DetectSyntaxCommand,
  StartTopicsDetectionJobCommand,
  DescribeTopicsDetectionJobCommand,
  BatchDetectSentimentCommand,
  BatchDetectEntitiesCommand,
} from '@aws-sdk/client-comprehend';
import { config } from '@/config';
import { logger } from '@/observability/logger';
import { metricsService } from '@/observability/metrics';
import { trace } from '@/observability/tracing';

export enum SentimentType {
  POSITIVE = 'POSITIVE',
  NEGATIVE = 'NEGATIVE',
  NEUTRAL = 'NEUTRAL',
  MIXED = 'MIXED',
}

export interface SentimentAnalysis {
  sentiment: SentimentType;
  confidence: number;
  scores: {
    positive: number;
    negative: number;
    neutral: number;
    mixed: number;
  };
}

export interface Entity {
  text: string;
  type: string; // PERSON, LOCATION, ORGANIZATION, DATE, etc.
  score: number;
  beginOffset: number;
  endOffset: number;
}

export interface KeyPhrase {
  text: string;
  score: number;
  beginOffset: number;
  endOffset: number;
}

export interface Language {
  code: string; // en, es, fr, de, etc.
  score: number;
}

export interface PiiEntity {
  text: string;
  type: string; // EMAIL, PHONE, SSN, CREDIT_CARD, etc.
  score: number;
  beginOffset: number;
  endOffset: number;
}

export interface ToxicContent {
  toxicity: number;
  categories: Array<{
    name: string; // PROFANITY, HATE_SPEECH, INSULT, etc.
    score: number;
  }>;
}

export interface SyntaxToken {
  text: string;
  partOfSpeech: string; // NOUN, VERB, ADJ, etc.
  beginOffset: number;
  endOffset: number;
}

export class ComprehendService {
  private client: ComprehendClient;

  constructor() {
    this.client = new ComprehendClient({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    logger.info('Comprehend service initialized');
  }

  /**
   * Analyze sentiment of text
   */
  @trace()
  async analyzeSentiment(text: string, languageCode: string = 'en'): Promise<SentimentAnalysis> {
    const startTime = Date.now();

    try {
      const command = new DetectSentimentCommand({
        Text: text,
        LanguageCode: languageCode,
      });

      const response = await this.client.send(command);

      const result: SentimentAnalysis = {
        sentiment: response.Sentiment as SentimentType,
        confidence: this.getHighestScore(response.SentimentScore),
        scores: {
          positive: response.SentimentScore?.Positive || 0,
          negative: response.SentimentScore?.Negative || 0,
          neutral: response.SentimentScore?.Neutral || 0,
          mixed: response.SentimentScore?.Mixed || 0,
        },
      };

      await metricsService.recordLatency('ComprehendSentiment', Date.now() - startTime);
      await metricsService.recordCustomMetric('SentimentAnalyzed', 1, {
        sentiment: result.sentiment,
      });

      return result;
    } catch (error) {
      logger.error('Failed to analyze sentiment', { error, text: text.substring(0, 100) });
      throw error;
    }
  }

  /**
   * Batch sentiment analysis for multiple texts
   */
  @trace()
  async batchAnalyzeSentiment(
    texts: string[],
    languageCode: string = 'en',
  ): Promise<SentimentAnalysis[]> {
    try {
      const command = new BatchDetectSentimentCommand({
        TextList: texts,
        LanguageCode: languageCode,
      });

      const response = await this.client.send(command);

      return (
        response.ResultList?.map((result) => ({
          sentiment: result.Sentiment as SentimentType,
          confidence: this.getHighestScore(result.SentimentScore),
          scores: {
            positive: result.SentimentScore?.Positive || 0,
            negative: result.SentimentScore?.Negative || 0,
            neutral: result.SentimentScore?.Neutral || 0,
            mixed: result.SentimentScore?.Mixed || 0,
          },
        })) || []
      );
    } catch (error) {
      logger.error('Failed to batch analyze sentiment', { error, count: texts.length });
      throw error;
    }
  }

  /**
   * Extract named entities (people, places, organizations, etc.)
   */
  @trace()
  async detectEntities(text: string, languageCode: string = 'en'): Promise<Entity[]> {
    try {
      const command = new DetectEntitiesCommand({
        Text: text,
        LanguageCode: languageCode,
      });

      const response = await this.client.send(command);

      return (
        response.Entities?.map((entity) => ({
          text: entity.Text || '',
          type: entity.Type || '',
          score: entity.Score || 0,
          beginOffset: entity.BeginOffset || 0,
          endOffset: entity.EndOffset || 0,
        })) || []
      );
    } catch (error) {
      logger.error('Failed to detect entities', { error });
      throw error;
    }
  }

  /**
   * Extract key phrases from text
   */
  @trace()
  async extractKeyPhrases(text: string, languageCode: string = 'en'): Promise<KeyPhrase[]> {
    try {
      const command = new DetectKeyPhrasesCommand({
        Text: text,
        LanguageCode: languageCode,
      });

      const response = await this.client.send(command);

      return (
        response.KeyPhrases?.map((phrase) => ({
          text: phrase.Text || '',
          score: phrase.Score || 0,
          beginOffset: phrase.BeginOffset || 0,
          endOffset: phrase.EndOffset || 0,
        })) || []
      );
    } catch (error) {
      logger.error('Failed to extract key phrases', { error });
      throw error;
    }
  }

  /**
   * Detect dominant language of text
   */
  @trace()
  async detectLanguage(text: string): Promise<Language[]> {
    try {
      const command = new DetectDominantLanguageCommand({
        Text: text,
      });

      const response = await this.client.send(command);

      return (
        response.Languages?.map((lang) => ({
          code: lang.LanguageCode || '',
          score: lang.Score || 0,
        })) || []
      );
    } catch (error) {
      logger.error('Failed to detect language', { error });
      throw error;
    }
  }

  /**
   * Detect personally identifiable information (PII)
   */
  @trace()
  async detectPII(text: string, languageCode: string = 'en'): Promise<PiiEntity[]> {
    try {
      const command = new DetectPiiEntitiesCommand({
        Text: text,
        LanguageCode: languageCode,
      });

      const response = await this.client.send(command);

      const piiEntities =
        response.Entities?.map((entity) => ({
          text: text.substring(entity.BeginOffset || 0, entity.EndOffset || 0),
          type: entity.Type || '',
          score: entity.Score || 0,
          beginOffset: entity.BeginOffset || 0,
          endOffset: entity.EndOffset || 0,
        })) || [];

      if (piiEntities.length > 0) {
        await metricsService.recordCustomMetric('PIIDetected', piiEntities.length);
        logger.warn('PII detected in text', { count: piiEntities.length });
      }

      return piiEntities;
    } catch (error) {
      logger.error('Failed to detect PII', { error });
      throw error;
    }
  }

  /**
   * Detect toxic content (profanity, hate speech, etc.)
   */
  @trace()
  async detectToxicContent(text: string, languageCode: string = 'en'): Promise<ToxicContent> {
    try {
      const command = new DetectToxicContentCommand({
        TextSegments: [{ Text: text }],
        LanguageCode: languageCode,
      });

      const response = await this.client.send(command);

      const segment = response.ResultList?.[0];
      const toxicity = segment?.Toxicity || 0;
      const categories =
        segment?.Labels?.map((label) => ({
          name: label.Name || '',
          score: label.Score || 0,
        })) || [];

      if (toxicity > 0.7) {
        await metricsService.recordCustomMetric('HighToxicityDetected', 1);
        logger.warn('High toxicity content detected', { toxicity, categories });
      }

      return { toxicity, categories };
    } catch (error) {
      logger.error('Failed to detect toxic content', { error });
      throw error;
    }
  }

  /**
   * Analyze syntax (parts of speech, grammar)
   */
  @trace()
  async analyzeSyntax(text: string, languageCode: string = 'en'): Promise<SyntaxToken[]> {
    try {
      const command = new DetectSyntaxCommand({
        Text: text,
        LanguageCode: languageCode,
      });

      const response = await this.client.send(command);

      return (
        response.SyntaxTokens?.map((token) => ({
          text: token.Text || '',
          partOfSpeech: token.PartOfSpeech?.Tag || '',
          beginOffset: token.BeginOffset || 0,
          endOffset: token.EndOffset || 0,
        })) || []
      );
    } catch (error) {
      logger.error('Failed to analyze syntax', { error });
      throw error;
    }
  }

  /**
   * Start topic modeling job for document collection
   */
  @trace()
  async startTopicModeling(
    documentsS3Uri: string,
    outputS3Uri: string,
    numberOfTopics: number = 10,
  ): Promise<string> {
    try {
      const command = new StartTopicsDetectionJobCommand({
        InputDataConfig: {
          S3Uri: documentsS3Uri,
          InputFormat: 'ONE_DOC_PER_LINE',
        },
        OutputDataConfig: {
          S3Uri: outputS3Uri,
        },
        DataAccessRoleArn: config.aws.iam.comprehendRole,
        NumberOfTopics: numberOfTopics,
      });

      const response = await this.client.send(command);
      const jobId = response.JobId;

      if (!jobId) {
        throw new Error('Failed to start topic modeling job');
      }

      logger.info('Topic modeling job started', { jobId, numberOfTopics });
      return jobId;
    } catch (error) {
      logger.error('Failed to start topic modeling', { error });
      throw error;
    }
  }

  /**
   * Get topic modeling job status and results
   */
  @trace()
  async getTopicModelingStatus(jobId: string): Promise<{
    status: string;
    topics?: any[];
    error?: string;
  }> {
    try {
      const command = new DescribeTopicsDetectionJobCommand({
        JobId: jobId,
      });

      const response = await this.client.send(command);

      return {
        status: response.TopicsDetectionJobProperties?.JobStatus || 'UNKNOWN',
        error: response.TopicsDetectionJobProperties?.Message,
      };
    } catch (error) {
      logger.error('Failed to get topic modeling status', { error, jobId });
      throw error;
    }
  }

  /**
   * Comprehensive content analysis
   * Combines multiple Comprehend features
   */
  @trace()
  async analyzeContent(
    text: string,
    languageCode?: string,
  ): Promise<{
    language: Language[];
    sentiment: SentimentAnalysis;
    entities: Entity[];
    keyPhrases: KeyPhrase[];
    pii: PiiEntity[];
    toxicity: ToxicContent;
    syntax: SyntaxToken[];
  }> {
    // Auto-detect language if not provided
    const languages = languageCode ? [{ code: languageCode, score: 1.0 }] : await this.detectLanguage(text);
    const detectedLanguage = languages[0]?.code || 'en';

    // Run all analyses in parallel
    const [sentiment, entities, keyPhrases, pii, toxicity, syntax] = await Promise.all([
      this.analyzeSentiment(text, detectedLanguage),
      this.detectEntities(text, detectedLanguage),
      this.extractKeyPhrases(text, detectedLanguage),
      this.detectPII(text, detectedLanguage),
      this.detectToxicContent(text, detectedLanguage),
      this.analyzeSyntax(text, detectedLanguage),
    ]);

    return {
      language: languages,
      sentiment,
      entities,
      keyPhrases,
      pii,
      toxicity,
      syntax,
    };
  }

  /**
   * Moderate user-generated content
   * Returns decision: approve, review, reject
   */
  @trace()
  async moderateUserContent(text: string): Promise<{
    decision: 'approve' | 'review' | 'reject';
    reasons: string[];
    sentiment: SentimentAnalysis;
    toxicity: ToxicContent;
    pii: PiiEntity[];
  }> {
    const [sentiment, toxicity, pii] = await Promise.all([
      this.analyzeSentiment(text),
      this.detectToxicContent(text),
      this.detectPII(text),
    ]);

    const reasons: string[] = [];
    let decision: 'approve' | 'review' | 'reject' = 'approve';

    // Check toxicity
    if (toxicity.toxicity > 0.8) {
      decision = 'reject';
      reasons.push('High toxicity detected');
    } else if (toxicity.toxicity > 0.5) {
      decision = 'review';
      reasons.push('Moderate toxicity detected');
    }

    // Check for hate speech
    const hateLabels = toxicity.categories.filter((cat) => cat.name === 'HATE_SPEECH' && cat.score > 0.7);
    if (hateLabels.length > 0) {
      decision = 'reject';
      reasons.push('Hate speech detected');
    }

    // Check for PII
    if (pii.length > 0) {
      decision = 'review';
      reasons.push(`PII detected: ${pii.map((p) => p.type).join(', ')}`);
    }

    // Check sentiment
    if (sentiment.sentiment === SentimentType.NEGATIVE && sentiment.confidence > 0.9) {
      if (decision === 'approve') decision = 'review';
      reasons.push('Highly negative sentiment');
    }

    await metricsService.recordCustomMetric('ContentModeration', 1, {
      decision,
    });

    return { decision, reasons, sentiment, toxicity, pii };
  }

  /**
   * Private helper methods
   */
  private getHighestScore(scores: any): number {
    if (!scores) return 0;
    return Math.max(
      scores.Positive || 0,
      scores.Negative || 0,
      scores.Neutral || 0,
      scores.Mixed || 0,
    );
  }

  // Singleton
  private static instance: ComprehendService;

  public static getInstance(): ComprehendService {
    if (!ComprehendService.instance) {
      ComprehendService.instance = new ComprehendService();
    }
    return ComprehendService.instance;
  }
}

export const comprehendService = ComprehendService.getInstance();
