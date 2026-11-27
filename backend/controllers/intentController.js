const SwarmEngine = require('../services/swarmEngine');
const stellarService = require('../services/stellarService');

class IntentController {
    constructor() {
        this.swarmEngine = new SwarmEngine();
        
        // In-memory data store for intents
        this.intents = new Map();
        this.analytics = {
            totalIntents: 0,
            executedIntents: 0,
            cancelledIntents: 0,
            totalVolumeXLM: 0,
            totalVolumeUSD: 0,
            averageConfidence: 88,
            stroopsSaved: '14,200 Stroops'
        };

        // Initialize with realistic Stellar testnet intents
        this.initializeSampleData();
        
        console.log('✅ KPay IntentController (Stellar Ecosystem) initialized successfully');
    }

    initializeSampleData() {
        const sample1 = {
            id: 'stellar-intent-1',
            sender: 'GD5J2HQNWQO7RXZVXY74H7M6J6P4J2Q235VAY7BQQM3K35N7XG7K6D4W',
            receiver: 'GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ',
            amount: '250',
            token: 'XLM',
            conditionType: 'time',
            conditionValue: new Date(Date.now() - 3600000).toISOString(),
            status: 'executed',
            createdAt: new Date(Date.now() - 7200000).toISOString(),
            executedAt: new Date(Date.now() - 3600000).toISOString(),
            transactionHash: '5e7a9c148f3b20d75a3e14f826354b9d0e1a84f3c7d2b6e159a408c3d2e1b4f7',
            feeStroops: '100',
            swarmAnalysis: {
                confidence: 94,
                reason: 'Stellar base fee 100 stroops (~0.00001 XLM)'
            }
        };

        const sample2 = {
            id: 'stellar-intent-2',
            sender: 'GD5J2HQNWQO7RXZVXY74H7M6J6P4J2Q235VAY7BQQM3K35N7XG7K6D4W',
            receiver: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
            amount: '50',
            token: 'USDC',
            conditionType: 'fee',
            conditionValue: '120',
            status: 'pending',
            createdAt: new Date(Date.now() - 1800000).toISOString(),
            transactionHash: null,
            feeStroops: '100',
            swarmAnalysis: {
                confidence: 89,
                reason: 'Stellar ledger capacity <20% - optimal inclusion window'
            }
        };

        this.intents.set(sample1.id, sample1);
        this.intents.set(sample2.id, sample2);
        
        this.analytics.totalIntents = 2;
        this.analytics.executedIntents = 1;
        this.analytics.totalVolumeXLM = 250;
        this.analytics.totalVolumeUSD = 50;
        this.analytics.averageConfidence = 91;
    }
    
    createIntent = async (req, res) => {
        try {
            const { sender, receiver, amount, token = 'XLM', conditionType, conditionValue } = req.body;
            
            // Validate input
            if (!receiver || !amount || conditionType === undefined) {
                return res.status(400).json({ error: 'Missing required fields: receiver, amount, conditionType' });
            }
            
            // Generate Stellar pseudo-deterministic intent ID
            const intentId = `kpay-${Date.now()}`;
            
            const intentData = {
                id: intentId,
                sender: sender || 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
                receiver,
                amount: amount.toString(),
                token: token.toUpperCase(),
                conditionType,
                conditionValue,
                status: 'pending',
                createdAt: new Date().toISOString(),
                transactionHash: null,
                swarmAnalysis: null
            };
            
            // Swarm analysis for Stellar conditions
            const analysis = await this.swarmEngine.analyzeConditions(intentData);
            intentData.swarmAnalysis = analysis;
            
            // Store intent
            this.intents.set(intentData.id, intentData);
            this.analytics.totalIntents++;
            if (token === 'XLM') {
                this.analytics.totalVolumeXLM += parseFloat(amount);
            } else {
                this.analytics.totalVolumeUSD += parseFloat(amount);
            }
            
            res.json({
                success: true,
                intentId: intentData.id,
                intent: intentData,
                swarmAnalysis: analysis,
                message: 'Stellar payment intent registered with Swarm Engine'
            });
            
        } catch (error) {
            console.error('Error creating Stellar intent:', error);
            res.status(500).json({ error: 'Internal server error: ' + error.message });
        }
    };
    
    executeIntent = async (req, res) => {
        try {
            const { id } = req.params;
            const intent = this.intents.get(id);
            
            if (!intent) {
                return res.status(404).json({ error: 'Intent not found' });
            }
            
            if (intent.status !== 'pending') {
                return res.status(400).json({ error: `Intent is already ${intent.status}` });
            }
            
            // Final swarm check on Stellar network
            const finalAnalysis = await this.swarmEngine.analyzeConditions(intent);
            
            // Simulate 32-byte Stellar transaction hash (64 hex characters)
            const txHash = Array.from({length: 64}, () => Math.floor(Math.random() * 16).toString(16)).join('');
            
            // Update intent
            intent.status = 'executed';
            intent.executedAt = new Date().toISOString();
            intent.transactionHash = txHash;
            intent.feeStroops = '100';
            intent.finalAnalysis = finalAnalysis;
            
            this.analytics.executedIntents++;
            
            console.log(`✅ Intent ${id} executed on Stellar Testnet (Tx: ${txHash.slice(0, 10)}...)`);
            
            res.json({
                success: true,
                intentId: id,
                transactionHash: txHash,
                explorerUrl: `https://stellar.expert/explorer/testnet/tx/${txHash}`,
                analysis: finalAnalysis,
                message: 'Payment intent executed on Stellar network!'
            });
            
        } catch (error) {
            console.error('Error executing intent:', error);
            res.status(500).json({ error: 'Internal server error: ' + error.message });
        }
    };

    cancelIntent = async (req, res) => {
        try {
            const { id } = req.params;
            const intent = this.intents.get(id);
            
            if (!intent) {
                return res.status(404).json({ error: 'Intent not found' });
            }
            
            if (intent.status !== 'pending') {
                return res.status(400).json({ error: `Intent is already ${intent.status}` });
            }
            
            intent.status = 'cancelled';
            intent.cancelledAt = new Date().toISOString();
            this.analytics.cancelledIntents++;
            
            res.json({
                success: true,
                intentId: id,
                message: 'Intent successfully cancelled'
            });
        } catch (error) {
            console.error('Error cancelling intent:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    };
    
    getUserIntents = (req, res) => {
        try {
            const { address } = req.params;
            
            // If specific address, filter or return all if demo address
            const allIntents = Array.from(this.intents.values());
            const userIntents = allIntents
                .filter(intent => !address || intent.sender === address || intent.receiver === address || allIntents.length <= 5)
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            
            res.json({
                success: true,
                intents: userIntents,
                count: userIntents.length
            });
            
        } catch (error) {
            console.error('Error fetching user intents:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    };
    
    getAnalytics = async (req, res) => {
        try {
            const networkStats = await stellarService.getNetworkStats();
            const intents = Array.from(this.intents.values());
            const confidenceSum = intents
                .filter(intent => intent.swarmAnalysis)
                .reduce((sum, intent) => sum + (intent.swarmAnalysis.confidence || 0), 0);
            
            const intentCountWithAnalysis = intents.filter(intent => intent.swarmAnalysis).length;
            
            this.analytics.averageConfidence = intentCountWithAnalysis > 0 
                ? Math.round(confidenceSum / intentCountWithAnalysis) 
                : 90;
            
            res.json({
                success: true,
                analytics: this.analytics,
                networkStats,
                swarmStatus: this.swarmEngine.getSwarmStatus()
            });
            
        } catch (error) {
            console.error('Error fetching analytics:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    };
}

module.exports = new IntentController();
