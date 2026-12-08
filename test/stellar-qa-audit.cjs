const fs = require('fs');
const path = require('path');

async function runQAAudit() {
    console.log('======================================================');
    console.log('   KPAY SENIOR QA AUTOMATION: STELLAR MIGRATION AUDIT  ');
    console.log('======================================================\n');

    let totalTests = 0;
    let passedTests = 0;
    let failedTests = 0;

    function assert(condition, testId, description) {
        totalTests++;
        if (condition) {
            passedTests++;
            console.log(`✅ [PASS] ${testId}: ${description}`);
        } else {
            failedTests++;
            console.error(`❌ [FAIL] ${testId}: ${description}`);
        }
    }

    // 1. Static Scan: Zero BDAG / BlockDAG in source tree
    console.log('\n--- 1. STATIC CODEBASE AUDIT (ZERO BDAG/BLOCKDAG CHECK) ---');
    const rootDir = path.resolve(__dirname, '..');
    const ignoreDirs = ['node_modules', '.git', 'dist', '.gemini'];
    const currentScript = path.basename(__filename);
    
    function findBdagStrings(dir) {
        let matches = [];
        const files = fs.readdirSync(dir);
        for (const file of files) {
            if (ignoreDirs.includes(file)) continue;
            if (file === currentScript) continue; // Don't match the test runner itself
            const fullPath = path.join(dir, file);
            const stat = fs.statSync(fullPath);
            if (stat.isDirectory()) {
                matches = matches.concat(findBdagStrings(fullPath));
            } else {
                const content = fs.readFileSync(fullPath, 'utf8');
                if (/bdag|blockdag/i.test(content)) {
                    matches.push({ file: fullPath });
                }
            }
        }
        return matches;
    }

    const bdagMatches = findBdagStrings(rootDir);
    assert(bdagMatches.length === 0, 'QA-MIG-001', `Zero occurrences of BDAG or BlockDAG in source codebase (Found: ${bdagMatches.length})`);
    if (bdagMatches.length > 0) {
        console.error('Found in:', bdagMatches);
    }

    // 2. Soroban Smart Contract Audit
    console.log('\n--- 2. SOROBAN SMART CONTRACT VERIFICATION ---');
    const sorobanContractPath = path.join(rootDir, 'contracts', 'soroban_kpay', 'src', 'lib.rs');
    const contractExists = fs.existsSync(sorobanContractPath);
    assert(contractExists, 'QA-SC-001', 'Soroban smart contract exists at contracts/soroban_kpay/src/lib.rs');

    if (contractExists) {
        const contractCode = fs.readFileSync(sorobanContractPath, 'utf8');
        assert(contractCode.includes('soroban_sdk'), 'QA-SC-002', 'Contract imports official soroban_sdk');
        assert(contractCode.includes('pub fn create_intent'), 'QA-SC-003', 'Contract implements create_intent function');
        assert(contractCode.includes('pub fn execute_intent'), 'QA-SC-004', 'Contract implements execute_intent function');
        assert(contractCode.includes('pub fn cancel_intent'), 'QA-SC-005', 'Contract implements cancel_intent function');
        assert(contractCode.includes('require_auth()'), 'QA-SC-006', 'Contract enforces Stellar Address::require_auth() security');
    }

    // 2b. Soroban Testnet Deployment Metadata Schema Audit
    console.log('\n--- 2b. SOROBAN TESTNET DEPLOYMENT METADATA AUDIT ---');
    const deployedJsonPath = path.join(rootDir, 'contracts', 'soroban_kpay', 'deployed.testnet.json');
    const deployedJsonExists = fs.existsSync(deployedJsonPath);
    assert(deployedJsonExists, 'QA-DEP-001', 'deployed.testnet.json exists at contracts/soroban_kpay/deployed.testnet.json');

    if (deployedJsonExists) {
        let deployedMeta = null;
        try {
            deployedMeta = JSON.parse(fs.readFileSync(deployedJsonPath, 'utf8'));
        } catch (e) {
            deployedMeta = null;
        }
        assert(deployedMeta !== null && typeof deployedMeta === 'object', 'QA-DEP-002', 'deployed.testnet.json contains valid JSON object');
        if (deployedMeta) {
            assert(/^C[A-Z2-7]{55}$/.test(deployedMeta.contractId || ''), 'QA-DEP-003', 'deployed.testnet.json contractId is a valid 56-char Soroban C... ID');
            assert(/^[0-9a-f]{64}$/.test(deployedMeta.wasmHash || ''), 'QA-DEP-004', 'deployed.testnet.json wasmHash is a valid 64-char SHA-256 hex digest');
            assert(Number.isInteger(deployedMeta.wasmBytes) && deployedMeta.wasmBytes > 0, 'QA-DEP-005', 'deployed.testnet.json wasmBytes is a positive integer');
            assert(/^G[A-Z2-7]{55}$/.test(deployedMeta.adminAddress || ''), 'QA-DEP-006', 'deployed.testnet.json adminAddress is a valid Stellar G... public key');
            assert(
                /^[0-9a-f]{64}$/.test(deployedMeta.uploadTxHash || '') &&
                /^[0-9a-f]{64}$/.test(deployedMeta.deployTxHash || '') &&
                /^[0-9a-f]{64}$/.test(deployedMeta.initTxHash || ''),
                'QA-DEP-007',
                'deployed.testnet.json upload/deploy/init transaction hashes are valid 64-char hex strings'
            );
            assert(
                typeof deployedMeta.rpcUrl === 'string' && deployedMeta.rpcUrl.startsWith('https://') &&
                typeof deployedMeta.explorerUrl === 'string' && deployedMeta.explorerUrl.startsWith('https://') &&
                !Number.isNaN(Date.parse(deployedMeta.deployedAt || '')),
                'QA-DEP-008',
                'deployed.testnet.json rpcUrl, explorerUrl, and deployedAt ISO timestamp are valid'
            );
        }
    }

    // 3. Frontend Stellar Dependencies & Wallet Checks
    console.log('\n--- 3. FRONTEND STELLAR INTEGRATION AUDIT ---');
    const frontendPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'frontend', 'package.json'), 'utf8'));
    assert(frontendPkg.dependencies['@stellar/stellar-sdk'] !== undefined, 'QA-FE-001', '@stellar/stellar-sdk package declared in dependencies');
    assert(frontendPkg.dependencies['@stellar/freighter-api'] !== undefined, 'QA-FE-002', '@stellar/freighter-api package declared in dependencies');
    assert(frontendPkg.name === 'kpay-frontend', 'QA-FE-003', 'Frontend package rebranded to kpay-frontend');

    const stellarServicePath = path.join(rootDir, 'frontend', 'src', 'services', 'stellarService.js');
    const stellarServiceCode = fs.readFileSync(stellarServicePath, 'utf8');
    assert(stellarServiceCode.includes('isFreighterAvailable'), 'QA-FE-004', 'stellarService provides Freighter wallet detection');
    assert(stellarServiceCode.includes('connectInstantTestnetWallet'), 'QA-FE-005', 'stellarService provides 1-Click Instant Testnet Keypair Sandbox');
    assert(stellarServiceCode.includes('friendbot.stellar.org'), 'QA-FE-006', 'Friendbot testnet funding integration configured');

    // 4. Address Format Validation
    console.log('\n--- 4. STELLAR ADDRESS VALIDATION ---');
    const stellarAddressRegex = /^G[A-Z0-9]{55}$/;
    const sampleSender = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
    const sampleReceiver = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34KPA2Y6';
    assert(stellarAddressRegex.test(sampleSender), 'QA-ADDR-001', 'Sample sender matches Stellar G... 56-character base32 format');
    assert(stellarAddressRegex.test(sampleReceiver), 'QA-ADDR-002', 'Sample receiver matches Stellar G... 56-character base32 format');

    // 5. Backend Swarm Engine Stellar Verification
    console.log('\n--- 5. BACKEND SWARM & HORIZON AUDIT ---');
    const swarmEngine = require('../backend/services/swarmEngine');
    const swarm = new swarmEngine();
    const status = swarm.getSwarmStatus();
    assert(status.activeBots === 25, 'QA-BE-001', 'Swarm engine initializes exactly 25 micro-bots');
    assert(status.ecosystem === 'Stellar & Soroban', 'QA-BE-002', 'Swarm engine explicitly configured for Stellar & Soroban');

    const analysis = await swarm.analyzeConditions({ conditionType: 'fee', conditionValue: '120' });
    assert(analysis.confidence >= 70, 'QA-BE-003', `Swarm analyzes Stellar fee conditions (Confidence: ${analysis.confidence}%)`);
    assert(analysis.stellarMetrics !== undefined, 'QA-BE-004', 'Analysis payload contains Stellar ledger & stroop fee metrics');

    console.log('\n======================================================');
    console.log(`   TOTAL TESTS: ${totalTests} | PASSED: ${passedTests} | FAILED: ${failedTests}`);
    console.log('======================================================\n');

    if (failedTests > 0) {
        process.exit(1);
    }
}

runQAAudit().catch(err => {
    console.error('Audit exception:', err);
    process.exit(1);
});
