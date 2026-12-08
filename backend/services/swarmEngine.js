const stellarService = require('./stellarService');

class SwarmEngine {
    constructor() {
        this.microbots = this.initializeMicrobots(25);
        this.confidenceThreshold = 75;
        this.lastRecommendation = null;
    }
    
    initializeMicrobots() {
        // Exact deterministic 25-bot roster matching documented specializations (6/5/5/5/4)
        const distribution = [
            { spec: 'stellar_fee_stats', count: 6, weight: 1.0 },
            { spec: 'ledger_congestion', count: 5, weight: 0.9 },
            { spec: 'sdex_liquidity_flow', count: 5, weight: 0.85 },
            { spec: 'soroban_compute_meter', count: 5, weight: 0.9 },
            { spec: 'temporal_patterns', count: 4, weight: 0.75 }
        ];

        const bots = [];
        let id = 0;
        for (const group of distribution) {
            for (let i = 0; i < group.count; i++) {
                bots.push({
                    id: id++,
                    specialization: group.spec,
                    weight: group.weight,
                    performance: 1.0,
                    lastVote: null
                });
            }
        }
        return bots;
    }
    
    async analyzeConditions(intentData = {}) {
        const [feeData, networkData, sdexData, feeHistory] = await Promise.all([
            this.fetchStellarFeeData(),
            this.fetchStellarNetworkData(),
            this.fetchSDEXLiquidity(intentData),
            this.fetchHistoricalLedgerFees(10)
        ]);
        
        const votes = [];
        
        for (const bot of this.microbots) {
            const vote = this.getBotVote(bot, feeData, networkData, sdexData, intentData, feeHistory);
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
        
        return this.aggregateVotes(votes, feeData, networkData, feeHistory);
    }
    
    getBotVote(bot, feeData, networkData, sdexData, intentData, feeHistory) {
        const baseConfidence = 0.78 + (bot.weight * 0.1);
        
        switch(bot.specialization) {
            case 'stellar_fee_stats':
                return this.analyzeStellarFee(bot, feeData, intentData, baseConfidence, feeHistory);
            case 'ledger_congestion':
                return this.analyzeLedgerCongestion(bot, networkData, baseConfidence);
            case 'temporal_patterns':
                return this.analyzeTemporal(bot, feeData, baseConfidence);
            case 'sdex_liquidity_flow':
                return this.analyzeLiquidity(bot, sdexData, baseConfidence);
            case 'stellar_mempool_density':
                return this.analyzeMempool(bot, networkData, baseConfidence);
            case 'soroban_compute_meter':
                return this.analyzeSoroban(bot, feeData, intentData, baseConfidence);
            default:
                return { recommend: true, confidence: 0.78, reason: 'Stellar network metrics nominal' };
        }
    }
    
    analyzeStellarFee(bot, feeData, intentData, baseConfidence, feeHistory = null) {
        const currentStroops = feeData.currentBaseFeeStroops;
        const trend = feeHistory?.trend || 'stable';
        const rollingP90 = feeHistory?.p90 || currentStroops;
        
        // Detect short-term fee spike from 10-ledger percentile history
        if (trend === 'rising' && currentStroops > rollingP90 && currentStroops > 150) {
            return {
                recommend: false,
                confidence: Math.min(baseConfidence + 0.08, 0.94),
                reason: `Short-term fee spike detected (${currentStroops} stroops > 10-ledger p90 ${rollingP90}, trend: rising)`
            };
        }

        // If user specified fee threshold in stroops
        if (intentData.conditionType === 'fee' && intentData.conditionValue) {
            const maxStroops = parseInt(intentData.conditionValue);
            if (currentStroops <= maxStroops) {
                const trendBonus = trend === 'falling' ? 0.03 : 0;
                return {
                    recommend: true,
                    confidence: Math.min(baseConfidence + 0.3 + trendBonus, 0.98),
                    reason: `Stellar fee is ${currentStroops} stroops (within threshold <= ${maxStroops}, 10-ledger trend: ${trend})`
                };
            } else {
                return {
                    recommend: false,
                    confidence: 0.85,
                    reason: `Stellar surge fee ${currentStroops} stroops exceeds target ${maxStroops} (trend: ${trend})`
                };
            }
        }
        
        if (currentStroops <= 120) {
            const trendAdj = trend === 'falling' ? 0.03 : trend === 'rising' ? -0.04 : 0;
            return {
                recommend: true,
                confidence: Math.min(Math.max(baseConfidence + 0.25 + trendAdj, 0.5), 0.95),
                reason: `Stellar base fee is optimal (${currentStroops} stroops ~0.00001 XLM, 10-ledger trend: ${trend})`
            };
        } else {
            return {
                recommend: currentStroops < 200 && trend !== 'rising',
                confidence: baseConfidence,
                reason: `Stellar fee at ${currentStroops} stroops (moderate surge, trend: ${trend})`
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
    
    analyzeLiquidity(bot, sdexData, baseConfidence) {
        const pathCount = sdexData?.paths?.length || 0;
        if (pathCount > 0) {
            return {
                recommend: true,
                confidence: Math.min(baseConfidence + 0.12, 0.94),
                reason: `Live Horizon SDEX confirmed ${pathCount} execution path(s)`
            };
        }
        return {
            recommend: true,
            confidence: Math.min(baseConfidence + 0.05, 0.86),
            reason: 'Native XLM settlement route ready (zero SDEX slippage)'
        };
    }
    
    analyzeMempool(bot, networkData, baseConfidence) {
        const txCount = networkData.transactionCount || 0;
        const opCount = networkData.operationCount || 0;
        if (txCount > 900) {
            return {
                recommend: false,
                confidence: 0.72,
                reason: `High Horizon ledger volume (${txCount} txs, ${opCount} ops in latest ledger)`
            };
        }
        return {
            recommend: true,
            confidence: Math.min(baseConfidence + 0.12, 0.94),
            reason: `Ledger #${networkData.latestLedger} clear (${txCount} txs, ${opCount} ops)`
        };
    }
    
    analyzeSoroban(bot, feeData, intentData, baseConfidence) {
        const p90 = feeData.p90Fee || 120;
        const withinBudget = p90 <= 500;
        return {
            recommend: withinBudget,
            confidence: withinBudget ? Math.min(baseConfidence + 0.11, 0.95) : 0.65,
            reason: `Soroban resource fee P90 at ${p90} stroops (optimal WASM headroom)`
        };
    }
    
    aggregateVotes(votes, feeData, networkData, feeHistory = null) {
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

        const resolvedHistory = feeHistory || {
            ledgerCount: 0,
            avgBaseFeeStroops: feeData.currentBaseFeeStroops,
            avgOperationCount: networkData.operationCount || 0,
            p10: feeData.minAcceptedFee || 100,
            p50: feeData.modeAcceptedFee || 100,
            p90: feeData.p90Fee || 100,
            trend: 'stable',
            feeDeltaPct: 0
        };
        
        this.lastRecommendation = {
            recommended: recommend,
            confidence: Math.round(aggregateConfidence),
            reason: topReason,
            timestamp: new Date().toISOString(),
            feeTrend: resolvedHistory.trend,
            feeHistory: {
                ledgerCount: resolvedHistory.ledgerCount,
                avgBaseFeeStroops: resolvedHistory.avgBaseFeeStroops,
                avgOperationCount: resolvedHistory.avgOperationCount,
                p10: resolvedHistory.p10,
                p50: resolvedHistory.p50,
                p90: resolvedHistory.p90,
                trend: resolvedHistory.trend,
                feeDeltaPct: resolvedHistory.feeDeltaPct
            },
            stellarMetrics: {
                baseFeeStroops: feeData.currentBaseFeeStroops,
                baseFeeXLM: feeData.currentBaseFeeXLM,
                capacityUsage: networkData.capacityUsage,
                latestLedger: networkData.latestLedger,
                rollingAvgBaseFeeStroops: resolvedHistory.avgBaseFeeStroops,
                rollingAvgOperationCount: resolvedHistory.avgOperationCount,
                feeTrend: resolvedHistory.trend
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

    async fetchHistoricalLedgerFees(limit = 10) {
        return await stellarService.getRecentLedgerFeeStats(limit);
    }

    async fetchSDEXLiquidity(intentData = {}) {
        const src = intentData.token === 'USDC' ? 'USDC' : 'native';
        const dst = intentData.destToken === 'USDC' ? 'USDC' : 'native';
        const amt = intentData.amount || '10';
        return await stellarService.findPaymentPaths(src, dst, amt);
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
