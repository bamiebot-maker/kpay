const fs = require('fs');
const path = require('path');

// KPAY_DATA_DIR lets a caller (tests, a staging job, a container volume) point
// the store somewhere other than the checkout. Without it the suite would write
// into the real backend/data/kpay_store.json.
const DATA_DIR = path.resolve(process.env.KPAY_DATA_DIR || path.join(__dirname, '../data'));
const DATA_FILE = path.join(DATA_DIR, 'kpay_store.json');

class StorageService {
    constructor() {
        this.ensureDirectory();
        this.data = this.load();
    }

    ensureDirectory() {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
    }

    getInitialState() {
        return {
            intents: {},
            analytics: {
                totalIntents: 0,
                executedIntents: 0,
                cancelledIntents: 0,
                totalVolumeXLM: 0,
                totalVolumeUSD: 0,
                averageConfidence: 0,
                stroopsSaved: '0 Stroops'
            }
        };
    }

    load() {
        try {
            if (fs.existsSync(DATA_FILE)) {
                const raw = fs.readFileSync(DATA_FILE, 'utf8');
                const parsed = JSON.parse(raw);
                return {
                    intents: parsed.intents || {},
                    analytics: parsed.analytics || this.getInitialState().analytics
                };
            }
        } catch (err) {
            console.warn('⚠️ Could not load storage file, initializing fresh store:', err.message);
        }
        const initial = this.getInitialState();
        this.persist(initial);
        return initial;
    }

    persist(data = this.data) {
        try {
            this.ensureDirectory();
            fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
        } catch (err) {
            console.error('❌ Failed to persist data to store:', err.message);
        }
    }

    getAllIntents() {
        return Object.values(this.data.intents).sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );
    }

    getIntent(id) {
        return this.data.intents[id] || null;
    }

    saveIntent(intent) {
        this.data.intents[intent.id] = intent;
        this.data.analytics.totalIntents = Object.keys(this.data.intents).length;
        
        const amountNum = parseFloat(intent.amount) || 0;
        if (intent.token === 'XLM') {
            this.data.analytics.totalVolumeXLM += amountNum;
        } else {
            this.data.analytics.totalVolumeUSD += amountNum;
        }

        this.persist();
        return intent;
    }

    updateIntent(id, updates) {
        if (!this.data.intents[id]) return null;
        this.data.intents[id] = { ...this.data.intents[id], ...updates };

        const all = Object.values(this.data.intents);
        this.data.analytics.executedIntents = all.filter(i => i.status === 'executed').length;
        this.data.analytics.cancelledIntents = all.filter(i => i.status === 'cancelled').length;

        this.persist();
        return this.data.intents[id];
    }

    getAnalytics() {
        const all = Object.values(this.data.intents);
        const withSwarm = all.filter(i => i.swarmAnalysis && i.swarmAnalysis.confidence);
        const avg = withSwarm.length > 0 
            ? Math.round(withSwarm.reduce((sum, i) => sum + i.swarmAnalysis.confidence, 0) / withSwarm.length) 
            : 0;
        
        this.data.analytics.averageConfidence = avg;
        return this.data.analytics;
    }

    clear() {
        this.data = this.getInitialState();
        this.persist();
    }
}

module.exports = new StorageService();
