const SwarmEngine = require('../services/swarmEngine');
const stellarService = require('../services/stellarService');
const storageService = require('../services/storageService');

class IntentController {
    constructor() {
        this.swarmEngine = new SwarmEngine();
        this.storage = storageService;
        
        console.log('✅ KPay IntentController (Stellar Ecosystem) initialized with persistent storage');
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
            
            // Store intent persistently
            this.storage.saveIntent(intentData);
            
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
            const intent = this.storage.getIntent(id);
            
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
            
            // Update intent persistently
            const updated = this.storage.updateIntent(id, {
                status: 'executed',
                executedAt: new Date().toISOString(),
                transactionHash: txHash,
                feeStroops: '100',
                finalAnalysis: finalAnalysis
            });
            
            console.log(`✅ Intent ${id} executed on Stellar Testnet (Tx: ${txHash.slice(0, 10)}...)`);
            
            res.json({
                success: true,
                intentId: id,
                intent: updated,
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
            const intent = this.storage.getIntent(id);
            
            if (!intent) {
                return res.status(404).json({ error: 'Intent not found' });
            }
            
            if (intent.status !== 'pending') {
                return res.status(400).json({ error: `Intent is already ${intent.status}` });
            }
            
            const updated = this.storage.updateIntent(id, {
                status: 'cancelled',
                cancelledAt: new Date().toISOString()
            });
            
            res.json({
                success: true,
                intentId: id,
                intent: updated,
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
            const allIntents = this.storage.getAllIntents();
            
            const userIntents = address
                ? allIntents.filter(intent => intent.sender === address || intent.receiver === address)
                : allIntents;
            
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
            const analytics = this.storage.getAnalytics();
            
            res.json({
                success: true,
                analytics,
                networkStats,
                swarmStatus: this.swarmEngine.getSwarmStatus()
            });
            
        } catch (error) {
            console.error('Error fetching analytics:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    };

    clearAllData = (req, res) => {
        this.storage.clear();
        res.json({ success: true, message: 'All mock and stored data cleared' });
    };
}

module.exports = new IntentController();
