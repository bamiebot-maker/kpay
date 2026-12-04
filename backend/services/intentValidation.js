/**
 * Request validation for the intent endpoints (issue #30).
 *
 * Pure functions: each validator takes a parsed JSON body and returns either
 * `{ ok: true }` or `{ ok: false, fields: { <field>: '<reason>' } }`. They do
 * not throw and do not touch `req`/`res`, so they are cheap to unit test and
 * the middleware that applies them stays a five-line wrapper.
 *
 * Addresses are checked against the `/^G[A-Z2-7]{55}$/` strkey shape the issue
 * asks for. The CRC16 checksum is deliberately not enforced here: the project's
 * own fixtures and demo data use well-formed placeholder addresses whose
 * checksum was never computed, and rejecting those would break existing flows.
 */

const ADDRESS_RE = /^G[A-Z2-7]{55}$/;
const AMOUNT_RE = /^\d+(\.\d{1,7})?$/;
const TOKEN_RE = /^[A-Za-z0-9]{1,12}$/;
const TX_HASH_RE = /^[a-f0-9]{64}$/i;
const CONDITION_TYPES = ['time', 'fee', 'manual'];
const MAX_AMOUNT = 500_000_000;

function checkAddress(value, field, fields, { required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fields[field] = `${field} is required`;
    return;
  }
  if (typeof value !== 'string') {
    fields[field] = `${field} must be a string`;
    return;
  }
  if (!ADDRESS_RE.test(value.trim())) {
    fields[field] = `${field} must be a Stellar G... address`;
  }
}

function checkAmount(value, field, fields) {
  if (value === undefined || value === null || value === '') {
    fields[field] = `${field} is required`;
    return;
  }
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string' || !AMOUNT_RE.test(text.trim())) {
    fields[field] = `${field} must be a positive number with at most 7 decimals`;
    return;
  }
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount <= 0) {
    fields[field] = `${field} must be greater than 0`;
    return;
  }
  if (amount > MAX_AMOUNT) {
    fields[field] = `${field} must not exceed ${MAX_AMOUNT}`;
  }
}

function checkToken(value, field, fields) {
  if (value === undefined || value === null || value === '') return;
  if (typeof value !== 'string' || !TOKEN_RE.test(value.trim())) {
    fields[field] = `${field} must be 1-12 alphanumeric characters`;
  }
}

function checkBoolean(value, field, fields) {
  if (value === undefined || value === null) return;
  if (typeof value !== 'boolean') {
    fields[field] = `${field} must be a boolean`;
  }
}

function checkConditionValue(value, conditionType, fields) {
  if (value === undefined || value === null || value === '') return;
  if (typeof value !== 'string' && typeof value !== 'number') {
    fields.conditionValue = 'conditionValue must be a string or a number';
    return;
  }
  const text = String(value).trim();
  if (text.length > 128) {
    fields.conditionValue = 'conditionValue must be at most 128 characters';
    return;
  }
  // A fee condition is a stroop ceiling the swarm compares numerically.
  if (conditionType === 'fee' && !/^\d+$/.test(text)) {
    fields.conditionValue = 'conditionValue must be an integer number of stroops for a fee condition';
  }
}

function checkReclaimDays(value, fields) {
  if (value === undefined || value === null || value === '') return;
  const text = String(value).trim();
  if (!/^\d+$/.test(text) || Number(text) > 3650) {
    fields.reclaimDays = 'reclaimDays must be a whole number of days between 0 and 3650';
  }
}

/**
 * Validates a `POST /api/intents/create` body.
 *
 * @param {object} body - Parsed JSON body
 * @returns {{ok: boolean, fields?: Record<string, string>}}
 */
function validateCreateIntent(body) {
  const data = body && typeof body === 'object' ? body : {};
  const fields = {};

  checkAddress(data.sender, 'sender', fields, { required: false });
  checkAddress(data.receiver, 'receiver', fields);
  checkAmount(data.amount, 'amount', fields);
  checkToken(data.token, 'token', fields);
  checkToken(data.destToken, 'destToken', fields);
  checkBoolean(data.isPathPayment, 'isPathPayment', fields);
  checkBoolean(data.isClaimableBalance, 'isClaimableBalance', fields);
  checkReclaimDays(data.reclaimDays, fields);

  if (data.conditionType === undefined || data.conditionType === null || data.conditionType === '') {
    fields.conditionType = `conditionType is required (one of: ${CONDITION_TYPES.join(', ')})`;
  } else if (typeof data.conditionType !== 'string' || !CONDITION_TYPES.includes(data.conditionType)) {
    fields.conditionType = `conditionType must be one of: ${CONDITION_TYPES.join(', ')}`;
  } else {
    checkConditionValue(data.conditionValue, data.conditionType, fields);
  }

  return Object.keys(fields).length > 0 ? { ok: false, fields } : { ok: true };
}

/**
 * Validates a `POST /api/intents/execute/:id` body. Every field is optional;
 * when present it must be well formed.
 *
 * @param {object} body - Parsed JSON body
 * @returns {{ok: boolean, fields?: Record<string, string>}}
 */
function validateExecuteIntent(body) {
  const data = body && typeof body === 'object' ? body : {};
  const fields = {};

  if (data.transactionHash !== undefined && data.transactionHash !== null && data.transactionHash !== '') {
    if (typeof data.transactionHash !== 'string' || !TX_HASH_RE.test(data.transactionHash)) {
      fields.transactionHash = 'transactionHash must be a 64-character hex string';
    }
  }
  if (data.ledger !== undefined && data.ledger !== null && data.ledger !== '') {
    const ledger = Number(data.ledger);
    if (!Number.isInteger(ledger) || ledger <= 0) {
      fields.ledger = 'ledger must be a positive integer';
    }
  }
  checkBoolean(data.onChain, 'onChain', fields);
  if (data.operationType !== undefined && data.operationType !== null && data.operationType !== '') {
    if (typeof data.operationType !== 'string' || data.operationType.trim().length > 32) {
      fields.operationType = 'operationType must be a string of at most 32 characters';
    }
  }

  return Object.keys(fields).length > 0 ? { ok: false, fields } : { ok: true };
}

module.exports = {
  CONDITION_TYPES,
  validateCreateIntent,
  validateExecuteIntent,
};
