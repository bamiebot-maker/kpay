const express = require('express');
const cors = require('cors');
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
