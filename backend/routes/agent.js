const express = require('express');
const router = express.Router();
const intentController = require('../controllers/intentController');
const SwarmEngine = require('../services/swarmEngine');
const stellarService = require('../services/stellarService');

const swarmEngine = new SwarmEngine();

/**
 * Model Context Protocol (MCP) & AI Agent Tool Declarations
 * Compatible with Stellar AI Agent Kit, LangChain, and LLM Tool Calling
 */
router.get('/tools', (req, res) => {
    res.json({
        name: 'KPay Stellar Intent Agent Suite',
        description: 'Autonomous payment intent execution and swarm intelligence tools on Stellar & Soroban',
        version: '1.0.0',
        tools: [
            {
                name: 'create_stellar_intent',
                description: 'Declare an autonomous payment intent on Stellar with time or stroop fee conditions',
                parameters: {
                    type: 'object',
                    properties: {
                        receiver: { type: 'string', description: 'Stellar recipient public key (G...)' },
                        amount: { type: 'string', description: 'Amount to send' },
                        token: { type: 'string', enum: ['XLM', 'USDC', 'EURC'], description: 'Source asset' },
                        destToken: { type: 'string', enum: ['XLM', 'USDC', 'EURC'], description: 'Target asset for SDEX path routing' },
                        conditionType: { type: 'string', enum: ['time', 'fee', 'manual'] },
                        conditionValue: { type: 'string', description: 'Target stroop base fee (e.g. 100) or ISO timestamp' }
                    },
                    required: ['receiver', 'amount', 'conditionType']
                }
            },
            {
                name: 'get_swarm_recommendation',
                description: 'Consult the 25-microbot Swarm Intelligence to assess Stellar ledger surge pricing and readiness',
                parameters: {
                    type: 'object',
                    properties: {
                        conditionType: { type: 'string' },
                        conditionValue: { type: 'string' }
                    }
                }
            },
            {
                name: 'get_stellar_fee_stats',
                description: 'Get real-time Stellar network base fees in stroops and 5-second ledger capacity usage'
            }
        ]
    });
});

// AI Agent tool execution endpoint
router.post('/execute-tool', async (req, res) => {
    try {
        const { toolName, args } = req.body;

        if (toolName === 'get_stellar_fee_stats') {
            const stats = await stellarService.getFeeStats();
            return res.json({ success: true, result: stats });
        }

        if (toolName === 'get_swarm_recommendation') {
            const analysis = await swarmEngine.analyzeConditions(args || {});
            return res.json({ success: true, result: analysis });
        }

        if (toolName === 'create_stellar_intent') {
            req.body = args;
            return intentController.createIntent(req, res);
        }

        res.status(400).json({ error: `Unknown tool: ${toolName}` });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
