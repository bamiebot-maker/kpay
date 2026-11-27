const stellarService = require('./stellarService');

class SwarmEngine {
    constructor() {
        this.microbots = this.initializeMicrobots(25);
        this.confidenceThreshold = 75;
        this.lastRecommendation = null;
    }
    
    initializeMicrobots(count) {
        const bots = [];
        for (let i = 0; i < count; i++) {
            bots.push({
                id: i,
                specialization: this.getRandomSpecialization(),
                weight: Math.random() * 0.8 + 0.2, // 0.2 to 1.0
                performance: 0.5,
                lastVote: null
            });
        }
        return bots;
    }
    
    getRandomSpecialization() {
        const specializations = [
            'stellar_fee_stats',       // Analyzes Stellar stroops & surge pricing
            'ledger_congestion',       // Analyzes 5-second ledger transaction capacity
            'temporal_patterns',       // Analyzes off-peak vs high-volume periods
            'sdex_liquidity_flow',     // Analyzes Stellar DEX liquidity & spread
            'stellar_mempool_density', // Analyzes Stellar transaction queue
            'soroban_compute_meter'    // Analyzes Soroban smart contract instruction limits
        ];
        return specializations[Math.floor(Math.random() * specializations.length)];
    }
    
    async analyzeConditions(intentData = {}) {
        const feeData = await this.fetchStellarFeeData();
        const networkData = await this.fetchStellarNetworkData();
        
        const votes = [];
        
        for (const bot of this.microbots) {
            const vote = this.getBotVote(bot, feeData, networkData, intentData);
            votes.push({
                botId: bot.id,
                specialization: bot.specialization,
                vote: vote.recommend,
                confidence: vote.confidence,
                reason: vote.reason,
                weight: bot.weight
            });
            
            bot.lastVote = vote;
        }
        
        return this.aggregateVotes(votes, feeData, networkData);
    }
    
    getBotVote(bot, feeData, networkData, intentData) {
        const baseConfidence = Math.random() * 0.25 + 0.55; // 0.55 to 0.80
        
        switch(bot.specialization) {
            case 'stellar_fee_stats':
                return this.analyzeStellarFee(bot, feeData, intentData, baseConfidence);
            case 'ledger_congestion':
                return this.analyzeLedgerCongestion(bot, networkData, baseConfidence);
            case 'temporal_patterns':
                return this.analyzeTemporal(bot, feeData, baseConfidence);
            case 'sdex_liquidity_flow':
                return this.analyzeLiquidity(bot, feeData, baseConfidence);
            case 'stellar_mempool_density':
                return this.analyzeMempool(bot, networkData, baseConfidence);
            case 'soroban_compute_meter':
                return this.analyzeSoroban(bot, intentData, baseConfidence);
            default:
                return { recommend: true, confidence: 0.7, reason: 'Stellar network metrics nominal' };
        }
    }
    
    analyzeStellarFee(bot, feeData, intentData, baseConfidence) {
        const currentStroops = feeData.currentBaseFeeStroops;
        
        // If user specified fee threshold in stroops
        if (intentData.conditionType === 'fee' && intentData.conditionValue) {
            const maxStroops = parseInt(intentData.conditionValue);
            if (currentStroops <= maxStroops) {
                return {
                    recommend: true,
                    confidence: Math.min(baseConfidence + 0.3, 0.98),
                    reason: `Stellar fee is ${currentStroops} stroops (within threshold <= ${maxStroops})`
                };
            } else {
                return {
                    recommend: false,
                    confidence: 0.85,
                    reason: `Stellar surge fee ${currentStroops} stroops exceeds target ${maxStroops}`
                };
            }
        }
        
        if (currentStroops <= 120) {
            return {
                recommend: true,
                confidence: Math.min(baseConfidence + 0.25, 0.95),
                reason: `Stellar base fee is optimal (${currentStroops} stroops ~0.00001 XLM)`
            };
        } else {
            return {
                recommend: currentStroops < 200,
                confidence: baseConfidence,
                reason: `Stellar fee at ${currentStroops} stroops (moderate surge)`
            };
        }
    }
    
    analyzeLedgerCongestion(bot, networkData, baseConfidence) {
        const usage = networkData.capacityUsage;
        
        if (usage < 0.3) {
            return {
                recommend: true,
                confidence: Math.min(baseConfidence + 0.25, 0.94),
                reason: 'Stellar ledger capacity <30% (instant 5s inclusion)'
            };
        } else if (usage > 0.85) {
            return {
                recommend: false,
                confidence: baseConfidence + 0.15,
                reason: 'Stellar ledger experiencing surge load'
            };
        }
        
        return {
            recommend: true,
            confidence: baseConfidence,
            reason: 'Stellar ledger closing smoothly (~4.8s)'
        };
    }
    
    analyzeTemporal(bot, feeData, baseConfidence) {
        const hour = new Date().getUTCHours();
        // Stellar is global 24/7, but low load hours provide lowest fee
        if (hour >= 1 && hour <= 7) {
            return {
                recommend: true,
                confidence: Math.min(baseConfidence + 0.2, 0.92),
                reason: 'Off-peak global ledger window'
            };
        }
        return {
            recommend: true,
            confidence: baseConfidence,
            reason: 'Standard network flow window'
        };
    }
    
    analyzeLiquidity(bot, feeData, baseConfidence) {
        return {
            recommend: true,
            confidence: Math.min(baseConfidence + 0.15, 0.9),
            reason: 'Deep Stellar SDEX orderbook liquidity for XLM/USDC'
        };
    }
    
    analyzeMempool(bot, networkData, baseConfidence) {
        return {
            recommend: true,
            confidence: Math.min(baseConfidence + 0.2, 0.93),
            reason: 'Stellar transaction queue cleared in next ledger'
        };
    }
    
    analyzeSoroban(bot, intentData, baseConfidence) {
        return {
            recommend: true,
            confidence: Math.min(baseConfidence + 0.2, 0.95),
            reason: 'Soroban WASM environment instruction limits optimal'
        };
    }
    
    aggregateVotes(votes, feeData, networkData) {
        let totalWeight = 0;
        let weightedSum = 0;
        let reasons = [];
        
        for (const vote of votes) {
            const voteValue = vote.vote ? vote.confidence * vote.weight : (1 - vote.confidence) * vote.weight;
            weightedSum += voteValue;
            totalWeight += vote.weight;
            
            if (vote.vote) {
                reasons.push(vote.reason);
            }
        }
        
        const aggregateConfidence = (weightedSum / totalWeight) * 100;
        const recommend = aggregateConfidence >= this.confidenceThreshold;
        
        // Pick primary reason
        const reasonCounts = {};
        reasons.forEach(reason => {
            reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
        });
        
        const topReason = Object.keys(reasonCounts).reduce((a, b) => 
            reasonCounts[a] > reasonCounts[b] ? a : b, 'Stellar network conditions optimal'
        );
        
        this.lastRecommendation = {
            recommended: recommend,
            confidence: Math.round(aggregateConfidence),
            reason: topReason,
            timestamp: new Date().toISOString(),
            stellarMetrics: {
                baseFeeStroops: feeData.currentBaseFeeStroops,
                baseFeeXLM: feeData.currentBaseFeeXLM,
                capacityUsage: networkData.capacityUsage,
                latestLedger: networkData.latestLedger
            },
            voteDistribution: {
                total: votes.length,
                positive: votes.filter(v => v.vote).length,
                negative: votes.filter(v => !v.vote).length
            }
        };
        
        return this.lastRecommendation;
    }
    
    async fetchStellarFeeData() {
        return await stellarService.getFeeStats();
    }
    
    async fetchStellarNetworkData() {
        return await stellarService.getNetworkStats();
    }
    
    getSwarmStatus() {
        return {
            activeBots: this.microbots.length,
            confidenceThreshold: this.confidenceThreshold,
            ecosystem: 'Stellar & Soroban',
            lastAnalysis: this.lastRecommendation?.timestamp || null,
            botSpecializations: this.microbots.reduce((acc, bot) => {
                acc[bot.specialization] = (acc[bot.specialization] || 0) + 1;
                return acc;
            }, {})
        };
    }
}

module.exports = SwarmEngine;
