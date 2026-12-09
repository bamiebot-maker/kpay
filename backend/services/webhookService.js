/**
 * KPay Automated Webhook Notification Engine
 * Dispatches non-blocking HTTP POST notifications (including Discord/Telegram compatible payloads)
 * when payment intents transition to 'executed' or 'cancelled' on the Stellar ledger.
 */

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 500;
const DEFAULT_TIMEOUT_MS = 5000;

function formatWebhookPayload(eventType, intent) {
  const payload = {
    event: `intent.${eventType}`,
    intentId: intent.id || intent.intentId || null,
    status: eventType,
    txHash: intent.txHash || intent.transactionHash || null,
    stellarAddress: intent.stellarAddress || intent.userAddress || intent.recipient || null,
    amount: intent.amount ?? null,
    asset: intent.asset || intent.token || 'XLM',
    ledgerTimestamp: intent.ledgerTimestamp || intent.executedAt || new Date().toISOString(),
  };

  return payload;
}

class WebhookService {
  constructor(options = {}) {
    this.defaultWebhookUrl = options.defaultWebhookUrl ?? process.env.KPAY_WEBHOOK_URL ?? '';
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.sleepImpl =
      options.sleepImpl ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  resolveWebhookUrl(intent) {
    const candidate = (intent && intent.webhookUrl) || this.defaultWebhookUrl;
    if (!candidate || typeof candidate !== 'string') return null;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }

  async deliverWithRetry(url, payload) {
    let lastError = null;
    for (let attempt = 1; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const res = await this.fetchImpl(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-KPay-Event': payload.event,
            'X-KPay-Attempt': String(attempt),
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (res && res.ok) {
          return { delivered: true, attempts: attempt, status: res.status };
        }
        lastError = new Error(`Webhook HTTP ${res ? res.status : 'NO_RESPONSE'}`);
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
      }

      if (attempt < this.maxRetries) {
        const delayMs = this.baseDelayMs * Math.pow(2, attempt - 1);
        await this.sleepImpl(delayMs);
      }
    }

    return {
      delivered: false,
      attempts: this.maxRetries,
      error: lastError ? lastError.message : 'Unknown webhook delivery failure',
    };
  }

  /**
   * Dispatches a webhook asynchronously without blocking the main swarm execution cycle.
   */
  notifyIntentStatus(eventType, intent) {
    if (eventType !== 'executed' && eventType !== 'cancelled') {
      return Promise.resolve({ skipped: true, reason: `Unsupported eventType: ${eventType}` });
    }
    const url = this.resolveWebhookUrl(intent);
    if (!url) {
      return Promise.resolve({ skipped: true, reason: 'No valid webhookUrl configured' });
    }
    const payload = formatWebhookPayload(eventType, intent);

    return new Promise((resolve) => {
      setImmediate(async () => {
        try {
          const result = await this.deliverWithRetry(url, payload);
          resolve({ ...result, payload, url });
        } catch (err) {
          resolve({ delivered: false, attempts: this.maxRetries, error: err.message, payload, url });
        }
      });
    });
  }
}

module.exports = {
  WebhookService,
  formatWebhookPayload,
  webhookService: new WebhookService(),
};
