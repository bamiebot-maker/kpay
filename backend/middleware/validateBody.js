/**
 * Express middleware that applies one of the validators in
 * `services/intentValidation` before the controller sees the body (issue #30).
 *
 * The failure shape is stable so the frontend can highlight fields:
 *
 *   400 { success: false, error: 'Validation failed', fields: { amount: '...' } }
 */

const { validateCreateIntent, validateExecuteIntent } = require('../services/intentValidation');

/**
 * @param {(body: object) => {ok: boolean, fields?: Record<string, string>}} validator
 * @returns {import('express').RequestHandler}
 */
function validateBody(validator) {
  return (req, res, next) => {
    const result = validator(req.body || {});
    if (result.ok) return next();
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      fields: result.fields,
    });
  };
}

module.exports = {
  validateBody,
  validateCreateIntentBody: validateBody(validateCreateIntent),
  validateExecuteIntentBody: validateBody(validateExecuteIntent),
};
