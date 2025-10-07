# Security Architecture & Threat Model

## Overview

This document outlines the security architecture, threat model, and mitigations for the Social Flow platform. We follow a **defense-in-depth** approach with multiple layers of security controls.

## Security Principles

1. **Least Privilege**: Every component has minimal permissions needed
2. **Defense in Depth**: Multiple overlapping security layers
3. **Fail Secure**: Systems fail closed, not open
4. **Zero Trust**: Verify every request, trust nothing
5. **Security by Design**: Security integrated from the start
6. **Audit Everything**: Comprehensive logging and monitoring

## Threat Model (STRIDE Analysis)

### S - Spoofing (Identity)

#### Threats
- **T1**: Attacker impersonates legitimate user
- **T2**: JWT token theft and replay
- **T3**: Session hijacking
- **T4**: API key theft
- **T5**: OAuth flow manipulation

#### Mitigations
- **M1.1**: Multi-factor authentication (TOTP/SMS)
- **M1.2**: JWT with short expiration (15 min access, 30 day refresh with rotation)
- **M1.3**: JWT includes `jti` (JWT ID) for replay prevention
- **M1.4**: Session tracking with device fingerprinting
- **M1.5**: IP address monitoring and geolocation anomaly detection
- **M1.6**: OAuth state parameter validation (CSRF protection)
- **M1.7**: Refresh token rotation with single-use enforcement
- **M1.8**: API keys hashed (bcrypt) and rate-limited
- **M1.9**: Cognito identity pool with temporary AWS credentials

#### Implementation
```typescript
// Session validation with device fingerprint
function validateSession(session: Session, request: Request): boolean {
  if (session.status !== 'ACTIVE') return false;
  if (session.expiresAt < new Date()) return false;
  
  // Device fingerprint check
  const currentFingerprint = generateFingerprint(request);
  if (session.device.fingerprint !== currentFingerprint) {
    logSecurityEvent('SUSPICIOUS_DEVICE', { sessionId: session.id });
    return false;
  }
  
  // IP geolocation change detection
  if (detectGeoAnom aly(session.device.ip, request.ip)) {
    requireStepUpAuth(session.userId);
  }
  
  return true;
}
```

---

### T - Tampering (Data Integrity)

#### Threats
- **T6**: Malicious modification of user content
- **T7**: SQL/NoSQL injection attacks
- **T8**: Parameter tampering in API requests
- **T9**: Race conditions in financial transactions
- **T10**: Modification of media files during upload

#### Mitigations
- **M2.1**: Input validation with Zod schemas on all endpoints
- **M2.2**: Parameterized queries (DynamoDB API prevents injection)
- **M2.3**: Cryptographic signatures for critical operations
- **M2.4**: Optimistic concurrency control (version numbers)
- **M2.5**: Idempotency keys for payment operations
- **M2.6**: Checksum verification for uploaded files
- **M2.7**: Content Security Policy (CSP) headers
- **M2.8**: Signed S3 URLs with expiration
- **M2.9**: Audit logging of all mutations

#### Implementation
```typescript
// Optimistic concurrency control
async function updatePost(postId: string, updates: PostUpdates, expectedVersion: number) {
  const result = await dynamodb.update({
    Key: { PK: `POST#${postId}`, SK: 'METADATA' },
    UpdateExpression: 'SET #data = :data, version = version + 1',
    ConditionExpression: 'version = :expectedVersion',
    ExpressionAttributeValues: {
      ':data': updates,
      ':expectedVersion': expectedVersion
    }
  });
  
  if (!result) {
    throw new ConflictError('Post was modified by another request');
  }
}
```

---

### R - Repudiation (Non-repudiation)

#### Threats
- **T11**: User denies performing an action
- **T12**: Loss of audit trail
- **T13**: Log tampering

#### Mitigations
- **M3.1**: Append-only audit log (Kinesis Firehose → S3)
- **M3.2**: Cryptographic log signing (future: blockchain anchoring)
- **M3.3**: Correlation IDs across all services
- **M3.4**: User action logging with timestamp and IP
- **M3.5**: Immutable S3 bucket for audit logs (Object Lock)
- **M3.6**: CloudWatch Logs with retention policy
- **M3.7**: X-Ray distributed tracing for request flows

#### Implementation
```typescript
// Audit event structure
interface AuditEvent {
  eventId: string;
  eventType: string;
  userId: string;
  timestamp: Date;
  ip: string;
  userAgent: string;
  action: string;
  resource: string;
  outcome: 'SUCCESS' | 'FAILURE';
  metadata: Record<string, unknown>;
  correlationId: string;
}

// Append to Kinesis Firehose
function logAuditEvent(event: AuditEvent) {
  firehose.putRecord({
    DeliveryStreamName: 'audit-logs-stream',
    Record: { Data: JSON.stringify(event) }
  });
}
```

---

### I - Information Disclosure (Confidentiality)

#### Threats
- **T14**: Exposure of PII (email, IP addresses)
- **T15**: Leak of authentication tokens
- **T16**: Exposure of internal system details in errors
- **T17**: Unencrypted data at rest
- **T18**: Unencrypted data in transit
- **T19**: IDOR (Insecure Direct Object Reference)

#### Mitigations
- **M4.1**: TLS 1.3 for all communications
- **M4.2**: Encryption at rest (KMS) for sensitive fields
- **M4.3**: Envelope encryption for PII (email, IP history)
- **M4.4**: Redaction of sensitive data in logs (Pino redact plugin)
- **M4.5**: Generic error messages to clients (no stack traces)
- **M4.6**: Authorization checks on every resource access
- **M4.7**: CloudFront signed URLs for private media
- **M4.8**: Secrets Manager for API keys and credentials
- **M4.9**: No sensitive data in query parameters or URLs
- **M4.10**: HTTP security headers (HSTS, X-Content-Type-Options)

#### Implementation
```typescript
// PII encryption with KMS envelope encryption
async function encryptPII(plaintext: string): Promise<string> {
  const dataKey = await kms.generateDataKey({
    KeyId: 'alias/social-flow-pii',
    KeySpec: 'AES_256'
  });
  
  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey.Plaintext, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  
  return JSON.stringify({
    ciphertext: encrypted.toString('base64'),
    encryptedDataKey: dataKey.CiphertextBlob.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64')
  });
}

// Authorization check
function checkAuthorization(userId: string, resource: Resource): boolean {
  if (resource.visibility === 'PUBLIC') return true;
  if (resource.ownerId === userId) return true;
  if (resource.visibility === 'FOLLOWERS' && isFollower(userId, resource.ownerId)) {
    return true;
  }
  return false;
}
```

---

### D - Denial of Service (Availability)

#### Threats
- **T20**: API rate limit bypass
- **T21**: Resource exhaustion (memory, CPU)
- **T22**: Amplification attacks
- **T23**: Slowloris / Slow POST attacks
- **T24**: DDoS attacks

#### Mitigations
- **M5.1**: Multi-layer rate limiting (WAF + API Gateway + Application)
- **M5.2**: Redis-based distributed rate limiting with Lua scripts
- **M5.3**: Adaptive rate limiting based on user behavior
- **M5.4**: CloudFront CDN for static assets
- **M5.5**: AWS WAF with rate-based rules
- **M5.6**: DynamoDB auto-scaling and on-demand mode
- **M5.7**: Lambda concurrency limits per function
- **M5.8**: Request size limits (1MB for JSON, 100MB for media)
- **M5.9**: Timeout enforcement on all external calls
- **M5.10**: Circuit breakers for downstream services
- **M5.11**: Query complexity limits for GraphQL

#### Implementation
```typescript
// Hybrid rate limiter (token bucket + sliding window)
class RateLimiter {
  async checkLimit(key: string, config: RateLimitConfig): Promise<boolean> {
    const now = Date.now();
    const windowKey = `${key}:${Math.floor(now / config.windowMs)}`;
    
    // Lua script for atomic rate limit check
    const script = `
      local bucket = KEYS[1]
      local window = KEYS[2]
      local tokens = tonumber(ARGV[1])
      local windowLimit = tonumber(ARGV[2])
      local now = tonumber(ARGV[3])
      
      -- Token bucket
      local current = tonumber(redis.call('GET', bucket) or tokens)
      if current < 1 then
        return 0
      end
      redis.call('DECR', bucket)
      redis.call('EXPIRE', bucket, 60)
      
      -- Sliding window
      local windowCount = tonumber(redis.call('INCR', window))
      redis.call('EXPIRE', window, 60)
      if windowCount > windowLimit then
        return 0
      end
      
      return 1
    `;
    
    const result = await redis.eval(script, 2, 
      `ratelimit:bucket:${key}`,
      `ratelimit:window:${windowKey}`,
      config.tokens,
      config.windowLimit,
      now
    );
    
    return result === 1;
  }
}
```

---

### E - Elevation of Privilege (Authorization)

#### Threats
- **T25**: Privilege escalation via role manipulation
- **T26**: Accessing admin-only endpoints
- **T27**: Bypassing content moderation
- **T28**: Modifying other users' content

#### Mitigations
- **M6.1**: Role-based access control (RBAC) with Cognito groups
- **M6.2**: Resource-level authorization checks
- **M6.3**: Separate IAM roles per Lambda function
- **M6.4**: Principle of least privilege for all AWS resources
- **M6.5**: Content ownership validation before mutations
- **M6.6**: Admin actions require step-up authentication
- **M6.7**: Immutable audit trail for privilege changes
- **M6.8**: Regular access reviews and least privilege audits

#### Implementation
```typescript
// Resource-level authorization
enum Permission {
  READ = 'READ',
  WRITE = 'WRITE',
  DELETE = 'DELETE',
  MODERATE = 'MODERATE',
  ADMIN = 'ADMIN'
}

function hasPermission(user: User, resource: Resource, permission: Permission): boolean {
  // Owner has all permissions except MODERATE/ADMIN
  if (resource.ownerId === user.id) {
    return permission !== Permission.MODERATE && permission !== Permission.ADMIN;
  }
  
  // Check role-based permissions
  if (user.roles.includes('MODERATOR') && permission === Permission.MODERATE) {
    return true;
  }
  
  if (user.roles.includes('ADMIN') && permission === Permission.ADMIN) {
    return true;
  }
  
  // Check resource visibility
  if (permission === Permission.READ) {
    return checkAuthorization(user.id, resource);
  }
  
  return false;
}
```

---

## Additional Security Threats

### Content Security

#### Threats
- **T29**: XSS (Cross-Site Scripting) in rich text
- **T30**: CSRF (Cross-Site Request Forgery)
- **T31**: Malicious file uploads (malware, scripts)
- **T32**: SSRF (Server-Side Request Forgery) via media URLs
- **T33**: Unicode confusables in usernames/hashtags

#### Mitigations
- **M7.1**: HTML sanitization (DOMPurify equivalent)
- **M7.2**: Content Security Policy with strict directives
- **M7.3**: CSRF tokens for state-changing operations
- **M7.4**: File type validation (MIME + magic bytes)
- **M7.5**: Virus scanning integration (ClamAV stub)
- **M7.6**: URL allowlist for media fetch operations
- **M7.7**: Unicode NFKC normalization for user inputs
- **M7.8**: Homograph attack detection
- **M7.9**: Separate domain for user-uploaded content

### Supply Chain Security

#### Threats
- **T34**: Compromised npm packages
- **T35**: Typosquatting attacks
- **T36**: Malicious dependencies

#### Mitigations
- **M8.1**: npm audit in CI/CD pipeline
- **M8.2**: Dependency pinning (exact versions)
- **M8.3**: Automated dependency updates (Dependabot)
- **M8.4**: License compliance checks
- **M8.5**: Private npm registry for internal packages
- **M8.6**: Code signing for releases
- **M8.7**: Regular security scanning (Snyk, GitHub Security)

### Operational Security

#### Threats
- **T37**: Credential leakage in code/logs
- **T38**: Insecure deployment practices
- **T39**: Insufficient monitoring/alerting

#### Mitigations
- **M9.1**: Secrets Manager for all credentials
- **M9.2**: No hardcoded secrets (enforced by gitleaks)
- **M9.3**: Environment-specific IAM roles
- **M9.4**: Least privilege IAM policies (validated by IAM Access Analyzer)
- **M9.5**: Multi-account AWS setup (dev/staging/prod isolation)
- **M9.6**: MFA required for AWS Console access
- **M9.7**: CloudTrail enabled on all accounts
- **M9.8**: GuardDuty for threat detection
- **M9.9**: Security Hub for compliance monitoring
- **M9.10**: Automated security patching (Systems Manager Patch Manager)

---

## Security Controls Matrix

| Control | Layer | Implementation | Status |
|---------|-------|----------------|--------|
| Authentication | Application | Cognito + Google OAuth | ✅ Implemented |
| Authorization | Application | RBAC + Resource-level checks | ✅ Implemented |
| Input Validation | Application | Zod schemas | ✅ Implemented |
| Output Encoding | Application | Sanitization library | ✅ Implemented |
| Rate Limiting | Application | Redis Lua scripts | ✅ Implemented |
| Encryption (Transit) | Network | TLS 1.3 | ✅ Implemented |
| Encryption (Rest) | Data | KMS envelope encryption | ✅ Implemented |
| Audit Logging | Observability | Kinesis Firehose | ✅ Implemented |
| WAF | Network | AWS WAF | 🔧 Configured |
| DDoS Protection | Network | CloudFront + Shield | 🔧 Configured |
| Secrets Management | Infrastructure | AWS Secrets Manager | ✅ Implemented |
| Vulnerability Scanning | CI/CD | npm audit + Snyk | ✅ Implemented |
| Content Moderation | Application | Rekognition + Comprehend | ✅ Implemented |
| Session Management | Application | DynamoDB + Redis | ✅ Implemented |
| CSRF Protection | Application | SameSite cookies + tokens | ✅ Implemented |

---

## Incident Response Plan

### 1. Detection
- CloudWatch Alarms for anomalies
- GuardDuty findings
- User reports

### 2. Containment
- Revoke compromised credentials
- Block malicious IPs in WAF
- Disable affected accounts/sessions

### 3. Eradication
- Patch vulnerabilities
- Rotate all potentially exposed secrets
- Remove malicious content

### 4. Recovery
- Restore from backups if needed
- Verify system integrity
- Gradual service restoration

### 5. Lessons Learned
- Post-mortem document
- Update threat model
- Improve detection/prevention

---

## Security Testing Strategy

### 1. Static Analysis
- ESLint security plugin
- TypeScript strict mode
- SAST tools (Semgrep)

### 2. Dependency Scanning
- npm audit (automated in CI)
- Snyk vulnerability database
- License compliance

### 3. Dynamic Testing
- OWASP ZAP automated scanning
- Burp Suite manual testing
- Authenticated API fuzzing

### 4. Penetration Testing
- Annual third-party pentest
- Quarterly internal security review
- Bug bounty program (future)

### 5. Security Unit Tests
```typescript
describe('Security', () => {
  it('prevents JWT replay attacks', async () => {
    const token = generateToken(user);
    await useToken(token);
    await expect(useToken(token)).rejects.toThrow('Token already used');
  });
  
  it('enforces rate limits', async () => {
    const requests = Array(101).fill(null).map(() => api.post('/posts'));
    const results = await Promise.allSettled(requests);
    const rejected = results.filter(r => r.status === 'rejected');
    expect(rejected.length).toBeGreaterThan(0);
  });
  
  it('sanitizes HTML input', () => {
    const malicious = '<script>alert("XSS")</script>';
    const sanitized = sanitizeHTML(malicious);
    expect(sanitized).not.toContain('<script>');
  });
});
```

---

## Compliance & Standards

### Frameworks
- **OWASP Top 10**: Addressed all categories
- **CIS AWS Foundations Benchmark**: Level 1 compliant
- **SOC 2 Type II**: Preparation in progress
- **GDPR**: Data protection by design

### Privacy
- User data encryption
- Right to access (data export)
- Right to deletion (tombstones)
- Consent management
- Cookie policy

---

## Security Metrics & KPIs

| Metric | Target | Current |
|--------|--------|---------|
| Mean Time to Detect (MTTD) | < 15 min | - |
| Mean Time to Respond (MTTR) | < 1 hour | - |
| False Positive Rate (Alerts) | < 5% | - |
| Vulnerability Remediation Time | < 7 days (critical) | - |
| Security Test Coverage | > 80% | - |
| Failed Login Rate | < 1% | - |
| Rate Limit Hit Rate | < 2% legitimate users | - |

---

## Future Enhancements

1. **Zero Trust Architecture**
   - mTLS for service-to-service communication
   - Service mesh (AWS App Mesh)

2. **Advanced Threat Detection**
   - ML-based anomaly detection
   - Behavioral biometrics

3. **Enhanced Audit**
   - Blockchain anchoring for audit logs
   - Tamper-proof evidence collection

4. **Automated Response**
   - Auto-remediation playbooks
   - AI-powered incident triage

---

## Contact

**Security Team**: security@socialflow.example.com
**Vulnerability Reports**: security@socialflow.example.com (PGP key available)
**Bug Bounty**: Coming soon

---

*Last Updated: 2024-10-07*
*Document Version: 1.0*
*Next Review: 2025-01-07*
