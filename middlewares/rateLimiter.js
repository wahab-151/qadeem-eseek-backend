/**
 * Rate Limiter Middleware
 * Simple in-memory rate limiting for API protection
 * Note: For production with multiple instances, use Redis-based rate limiting
 */

// Store for rate limit tracking
const requestCounts = new Map();

// Clean up old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of requestCounts.entries()) {
    if (now - data.windowStart > data.windowMs * 2) {
      requestCounts.delete(key);
    }
  }
}, 5 * 60 * 1000);

/**
 * Create a rate limiter middleware
 * @param {Object} options - Rate limiter options
 * @param {number} options.windowMs - Time window in milliseconds
 * @param {number} options.max - Maximum requests per window
 * @param {string} options.message - Error message when rate limited
 * @param {boolean} options.skipSuccessfulRequests - Don't count successful requests
 * @param {Function} options.keyGenerator - Custom function to generate rate limit key
 */
export function createRateLimiter(options = {}) {
  const {
    windowMs = 60 * 1000, // 1 minute default
    max = 100, // 100 requests per window default
    message = 'Too many requests, please try again later.',
    skipSuccessfulRequests = false,
    keyGenerator = (req) => req.ip || req.connection.remoteAddress || 'unknown',
  } = options;

  return (req, res, next) => {
    const key = keyGenerator(req);
    const now = Date.now();

    let record = requestCounts.get(key);

    // Reset if window expired
    if (!record || now - record.windowStart > windowMs) {
      record = {
        count: 0,
        windowStart: now,
        windowMs,
      };
      requestCounts.set(key, record);
    }

    record.count++;

    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - record.count));
    res.setHeader('X-RateLimit-Reset', new Date(record.windowStart + windowMs).toISOString());

    if (record.count > max) {
      res.setHeader('Retry-After', Math.ceil((record.windowStart + windowMs - now) / 1000));
      return res.status(429).json({
        success: false,
        message,
        retryAfter: Math.ceil((record.windowStart + windowMs - now) / 1000),
      });
    }

    // Optionally decrement count for successful requests
    if (skipSuccessfulRequests) {
      const originalEnd = res.end;
      res.end = function (...args) {
        if (res.statusCode < 400) {
          record.count = Math.max(0, record.count - 1);
        }
        return originalEnd.apply(this, args);
      };
    }

    next();
  };
}

// Pre-configured rate limiters for common use cases

// General API rate limiter (100 requests per minute)
export const generalLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again after a minute.',
});

// Strict limiter for auth endpoints (10 requests per 15 minutes)
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: 'Too many authentication attempts, please try again after 15 minutes.',
  keyGenerator: (req) => `auth_${req.ip || req.connection.remoteAddress || 'unknown'}`,
});

// Login specific limiter (5 failed attempts per 15 minutes)
export const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts, please try again after 15 minutes.',
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login_${req.ip || req.connection.remoteAddress || 'unknown'}`,
});

// Password reset limiter (3 requests per hour)
export const passwordResetLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  message: 'Too many password reset requests, please try again after an hour.',
  keyGenerator: (req) => `pwreset_${req.ip || req.body?.email || 'unknown'}`,
});

// Order creation limiter (20 orders per hour)
export const orderLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: 'Too many order requests, please try again later.',
  keyGenerator: (req) => `order_${req.user?.id || req.ip || 'unknown'}`,
});

// Search/listing limiter (200 requests per minute - more generous)
export const searchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 200,
  message: 'Too many search requests, please slow down.',
});

export default {
  createRateLimiter,
  generalLimiter,
  authLimiter,
  loginLimiter,
  passwordResetLimiter,
  orderLimiter,
  searchLimiter,
};
