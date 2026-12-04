const express = require('express');
const router = express.Router();
const intentController = require('../controllers/intentController');
const stellarService = require('../services/stellarService');
const {
    validateCreateIntentBody,
    validateExecuteIntentBody,
} = require('../middleware/validateBody');

// Create new payment intent
router.post('/create', validateCreateIntentBody, (req, res) => intentController.createIntent(req, res));

// Execute existing intent
router.post('/execute/:id', validateExecuteIntentBody, (req, res) => intentController.executeIntent(req, res));

// Cancel existing intent
router.post('/cancel/:id', (req, res) => intentController.cancelIntent(req, res));

// Get user's intents (supports with or without address param)
router.get('/user', (req, res) => intentController.getUserIntents(req, res));
router.get('/user/:address', (req, res) => intentController.getUserIntents(req, res));

// Get analytics overview
router.get('/analytics/overview', (req, res) => intentController.getAnalytics(req, res));

// Fund with Friendbot (Stellar Testnet)
router.get('/friendbot/:address', async (req, res) => {
    const result = await stellarService.fundWithFriendbot(req.params.address);
    res.json(result);
});

module.exports = router;
