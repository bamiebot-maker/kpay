const fs = require('fs');
const path = require('path');

const DEFAULT_DATA_DIR = path.resolve(__dirname, '../data');
const DEFAULT_DATA_FILE = path.join(DEFAULT_DATA_DIR, 'kpay_store.json');
const DEFAULT_COLLECTION = 'kpay_intents';

function getInitialAnalytics() {
    return {
        totalIntents: 0,
        executedIntents: 0,
        cancelledIntents: 0,
        totalVolumeXLM: 0,
        totalVolumeUSD: 0,
        averageConfidence: 0,
        stroopsSaved: '0 Stroops'
    };
}

function computeAnalyticsFromIntents(intents) {
    const analytics = getInitialAnalytics();
    analytics.totalIntents = intents.length;
    analytics.executedIntents = intents.filter(i => i.status === 'executed').length;
    analytics.cancelledIntents = intents.filter(i => i.status === 'cancelled').length;

    let totalXLM = 0;
    let totalUSD = 0;
    for (const intent of intents) {
        const amountNum = parseFloat(intent.amount) || 0;
        if ((intent.token || 'XLM').toUpperCase() === 'XLM') {
            totalXLM += amountNum;
        } else {
            totalUSD += amountNum;
        }
    }
    analytics.totalVolumeXLM = totalXLM;
    analytics.totalVolumeUSD = totalUSD;

    const withSwarm = intents.filter(
        i => i.swarmAnalysis && typeof i.swarmAnalysis.confidence === 'number'
    );
    analytics.averageConfidence = withSwarm.length > 0
        ? Math.round(
            withSwarm.reduce((sum, i) => sum + i.swarmAnalysis.confidence, 0) / withSwarm.length
        )
        : 0;

    return analytics;
}

function sortByCreatedAtDesc(intents) {
    return [...intents].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
}

/**
 * Local JSON file persistence adapter (default fallback for local dev & CI).
 */
class LocalJsonAdapter {
    constructor(options = {}) {
        this.name = 'local-json';
        this.dataFile = options.dataFile || DEFAULT_DATA_FILE;
        this.dataDir = path.dirname(this.dataFile);
        this.ensureDirectory();
        this.data = this.load();
    }

    ensureDirectory() {
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
    }

    getInitialState() {
        return {
            intents: {},
            analytics: getInitialAnalytics()
        };
    }

    load() {
        try {
            if (fs.existsSync(this.dataFile)) {
                const raw = fs.readFileSync(this.dataFile, 'utf8');
                const parsed = JSON.parse(raw);
                return {
                    intents: parsed.intents || {},
                    analytics: parsed.analytics || getInitialAnalytics()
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
            fs.writeFileSync(this.dataFile, JSON.stringify(data, null, 2), 'utf8');
        } catch (err) {
            console.error('❌ Failed to persist data to store:', err.message);
        }
    }

    async getAllIntents() {
        return sortByCreatedAtDesc(Object.values(this.data.intents));
    }

    async getIntent(id) {
        return this.data.intents[id] || null;
    }

    async saveIntent(intent) {
        this.data.intents[intent.id] = intent;
        this.data.analytics = computeAnalyticsFromIntents(Object.values(this.data.intents));
        this.persist();
        return intent;
    }

    async updateIntent(id, updates) {
        if (!this.data.intents[id]) return null;
        this.data.intents[id] = { ...this.data.intents[id], ...updates };
        this.data.analytics = computeAnalyticsFromIntents(Object.values(this.data.intents));
        this.persist();
        return this.data.intents[id];
    }

    async getAnalytics() {
        this.data.analytics = computeAnalyticsFromIntents(Object.values(this.data.intents));
        return this.data.analytics;
    }

    async clear() {
        this.data = this.getInitialState();
        this.persist();
    }
}

/**
 * Cloud Firestore persistence adapter backed by Firebase Admin SDK.
 */
class FirestoreAdapter {
    constructor(db, options = {}) {
        if (!db || typeof db.collection !== 'function') {
            throw new Error('FirestoreAdapter requires a valid Firestore client instance');
        }
        this.name = 'firestore';
        this.db = db;
        this.collectionName = options.collectionName || DEFAULT_COLLECTION;
    }

    collection() {
        return this.db.collection(this.collectionName);
    }

    async getAllIntents() {
        const snapshot = await this.collection().get();
        const intents = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data) intents.push(data);
        });
        return sortByCreatedAtDesc(intents);
    }

    async getIntent(id) {
        const doc = await this.collection().doc(id).get();
        if (!doc || !doc.exists) return null;
        return doc.data();
    }

    async saveIntent(intent) {
        await this.collection().doc(intent.id).set(intent);
        return intent;
    }

    async updateIntent(id, updates) {
        const ref = this.collection().doc(id);
        const existing = await ref.get();
        if (!existing || !existing.exists) return null;
        const merged = { ...existing.data(), ...updates };
        await ref.set(merged, { merge: true });
        return merged;
    }

    async getAnalytics() {
        const intents = await this.getAllIntents();
        return computeAnalyticsFromIntents(intents);
    }

    async clear() {
        const snapshot = await this.collection().get();
        const deletions = [];
        snapshot.forEach(doc => {
            deletions.push(this.collection().doc(doc.id).delete());
        });
        await Promise.all(deletions);
    }
}

/**
 * Resolve the active storage adapter: uses Firestore when
 * GOOGLE_APPLICATION_CREDENTIALS is configured and firebase-admin initializes
 * cleanly, otherwise falls back to LocalJsonAdapter.
 */
function createStorageAdapter(options = {}) {
    if (options.firestoreClient) {
        return new FirestoreAdapter(options.firestoreClient, options);
    }

    const credsPath =
        options.credentialsPath !== undefined
            ? options.credentialsPath
            : process.env.GOOGLE_APPLICATION_CREDENTIALS;

    if (credsPath) {
        try {
            const loadAdmin = options.loadFirebaseAdmin || (() => require('firebase-admin'));
            const admin = loadAdmin();
            if (!admin.apps || admin.apps.length === 0) {
                admin.initializeApp({
                    credential: admin.credential.applicationDefault()
                });
            }
            const db = admin.firestore();
            console.log('✅ KPay StorageService connected to Cloud Firestore');
            return new FirestoreAdapter(db, options);
        } catch (err) {
            console.warn(
                `⚠️ Firestore unavailable (${err.message}); falling back to LocalJsonAdapter`
            );
        }
    }

    return new LocalJsonAdapter(options);
}

/**
 * Uniform async StorageService facade delegating to the configured adapter.
 */
class StorageService {
    constructor(options = {}) {
        this.adapter = options.adapter || createStorageAdapter(options);
    }

    getAdapterName() {
        return this.adapter.name;
    }

    async getAllIntents() {
        return this.adapter.getAllIntents();
    }

    async getIntent(id) {
        return this.adapter.getIntent(id);
    }

    async saveIntent(intent) {
        return this.adapter.saveIntent(intent);
    }

    async updateIntent(id, updates) {
        return this.adapter.updateIntent(id, updates);
    }

    async getAnalytics() {
        return this.adapter.getAnalytics();
    }

    async clear() {
        return this.adapter.clear();
    }
}

const defaultInstance = new StorageService();
defaultInstance.StorageService = StorageService;
defaultInstance.LocalJsonAdapter = LocalJsonAdapter;
defaultInstance.FirestoreAdapter = FirestoreAdapter;
defaultInstance.createStorageAdapter = createStorageAdapter;

module.exports = defaultInstance;
