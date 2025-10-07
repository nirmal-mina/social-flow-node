/**
 * Subscription Entity
 * Represents a user's subscription plan
 */

export type SubscriptionPlan = 'free' | 'pro' | 'enterprise';

export type SubscriptionStatus = 
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'incomplete'
  | 'incomplete_expired'
  | 'trialing'
  | 'unpaid';

export interface SubscriptionLimits {
  maxVideosPerMonth: number;
  maxVideoLengthMinutes: number;
  maxStorageGB: number;
  maxLivestreamsPerMonth: number;
  maxLivestreamDurationHours: number;
  apiCallsPerMinute: number;
  maxFollowers: number;
  customDomain: boolean;
  analytics: boolean;
  prioritySupport: boolean;
  noAds: boolean;
}

export interface Subscription {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  stripeCustomerId: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
  limits: SubscriptionLimits;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt?: Date;
  trialStart?: Date;
  trialEnd?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface UsageRecord {
  id: string;
  userId: string;
  subscriptionId: string;
  metric: string; // 'videos', 'storage', 'livestreams', 'api_calls'
  quantity: number;
  timestamp: Date;
  idempotencyKey: string;
}

export interface Invoice {
  id: string;
  userId: string;
  subscriptionId: string;
  stripeInvoiceId: string;
  amountDue: number;
  amountPaid: number;
  currency: string;
  status: 'draft' | 'open' | 'paid' | 'void' | 'uncollectible';
  hostedInvoiceUrl?: string;
  invoicePdf?: string;
  lines: InvoiceLineItem[];
  createdAt: Date;
  dueDate?: Date;
  paidAt?: Date;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  amount: number;
  quantity: number;
  unitAmount: number;
  period: {
    start: Date;
    end: Date;
  };
}

/**
 * Subscription plan configurations
 */
export const SUBSCRIPTION_PLANS: Record<SubscriptionPlan, SubscriptionLimits> = {
  free: {
    maxVideosPerMonth: 5,
    maxVideoLengthMinutes: 15,
    maxStorageGB: 5,
    maxLivestreamsPerMonth: 0,
    maxLivestreamDurationHours: 0,
    apiCallsPerMinute: 60,
    maxFollowers: -1, // unlimited
    customDomain: false,
    analytics: false,
    prioritySupport: false,
    noAds: false,
  },
  pro: {
    maxVideosPerMonth: 50,
    maxVideoLengthMinutes: 60,
    maxStorageGB: 100,
    maxLivestreamsPerMonth: 10,
    maxLivestreamDurationHours: 4,
    apiCallsPerMinute: 300,
    maxFollowers: -1, // unlimited
    customDomain: true,
    analytics: true,
    prioritySupport: false,
    noAds: true,
  },
  enterprise: {
    maxVideosPerMonth: -1, // unlimited
    maxVideoLengthMinutes: -1, // unlimited
    maxStorageGB: 1000,
    maxLivestreamsPerMonth: -1, // unlimited
    maxLivestreamDurationHours: -1, // unlimited
    apiCallsPerMinute: 1000,
    maxFollowers: -1, // unlimited
    customDomain: true,
    analytics: true,
    prioritySupport: true,
    noAds: true,
  },
};

/**
 * Subscription pricing (monthly in USD cents)
 */
export const SUBSCRIPTION_PRICING: Record<SubscriptionPlan, number> = {
  free: 0,
  pro: 1999, // $19.99
  enterprise: 9999, // $99.99
};
