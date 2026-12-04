const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const YAML = require('yaml');
const intentRoutes = require('./routes/intents');
const swarmRoutes = require('./routes/swarm');
const agentRoutes = require('./routes/agent');

const app = express();
const PORT = process.env.PORT || 3005;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/intents', intentRoutes);
app.use('/api/swarm', swarmRoutes);
app.use('/api/agent', agentRoutes);

// OpenAPI 3.0 document for the endpoints above (docs/openapi.yaml). Parsed once
// per process; a broken document is a 500 rather than a crash at startup.
let openapiSpec;
app.get('/api/docs', (req, res) => {
    try {
        if (!openapiSpec) {
            const file = path.join(__dirname, '..', 'docs', 'openapi.yaml');
            openapiSpec = YAML.parse(fs.readFileSync(file, 'utf8'));
        }
        res.json(openapiSpec);
    } catch (e) {
        res.status(500).json({ error: 'OpenAPI document unavailable' });
    }
});

// Health check with Stellar status
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date().toISOString(),
        service: 'KPay Backend (Stellar Ecosystem)',
        network: 'Stellar Testnet',
        horizonUrl: 'https://horizon-testnet.stellar.org',
        version: '2.0.0'
    });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`🚀 KPay Backend running on port ${PORT}`);
        console.log(`⭐ Stellar Ecosystem Integration: ACTIVE`);
        console.log(`🐝 Swarm Intelligence Engine: ACTIVE`);
        console.log(`💧 LiquidFlow Mode: ENABLED`);
    });
}

module.exports = app;
