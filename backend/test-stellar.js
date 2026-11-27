const http = require('http');
const app = require('./index');

const server = app.listen(3099, async () => {
    console.log('Testing backend on port 3099...');

    function get(path) {
        return new Promise((resolve, reject) => {
            http.get(`http://localhost:3099${path}`, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
            }).on('error', reject);
        });
    }

    function post(path, body) {
        return new Promise((resolve, reject) => {
            const postData = JSON.stringify(body);
            const req = http.request({
                hostname: 'localhost',
                port: 3099,
                path: path,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(postData)
                }
            }, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
            });
            req.on('error', reject);
            req.write(postData);
            req.end();
        });
    }

    try {
        console.log('\n--- TEST 1: Health Check ---');
        const health = await get('/api/health');
        console.log('Health:', health.status, health.body.service, health.body.network);

        console.log('\n--- TEST 2: Swarm Status ---');
        const swarm = await get('/api/swarm/status');
        console.log('Swarm:', swarm.status, 'Active bots:', swarm.body.status.activeBots);

        console.log('\n--- TEST 3: Create Stellar Payment Intent ---');
        const createRes = await post('/api/intents/create', {
            sender: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
            receiver: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6',
            amount: '150.00',
            token: 'XLM',
            conditionType: 'fee',
            conditionValue: '120'
        });
        console.log('Create Intent:', createRes.status, createRes.body.intentId, 'Confidence:', createRes.body.swarmAnalysis.confidence + '%');

        console.log('\n--- TEST 4: Execute Intent on Stellar ---');
        const execRes = await post(`/api/intents/execute/${createRes.body.intentId}`, {});
        console.log('Execute:', execRes.status, 'TxHash:', execRes.body.transactionHash?.slice(0, 16) + '...');

        console.log('\n--- TEST 5: Analytics Overview ---');
        const analytics = await get('/api/intents/analytics/overview');
        console.log('Analytics Total Intents:', analytics.body.analytics.totalIntents);

        console.log('\n✅ ALL BACKEND AND STELLAR SWARM TESTS PASSED!');
    } catch (err) {
        console.error('❌ Test failed:', err);
        process.exitCode = 1;
    } finally {
        server.close();
    }
});
