/**
 * KPay Testnet Contract & Environment Verification Script
 */

const { Server, Networks } = require('@stellar/stellar-sdk');

const HORIZON_TESTNET = 'https://horizon-testnet.stellar.org';
const server = new Server(HORIZON_TESTNET);

async function verifyEnvironment() {
  console.log('--- Verifying Stellar Horizon Connection ---');
  try {
    const feeStats = await server.feeStats();
    console.log(`Current Base Fee: ${feeStats.last_ledger_base_fee} stroops`);
    console.log(`P10 Fee: ${feeStats.fee_charged.p10} stroops`);
    console.log(`Ledger Capacity Usage: ${feeStats.ledger_capacity_usage}`);
    console.log('✅ Stellar Horizon Testnet is healthy and reachable.\n');

    console.log('--- Verifying Contract Artifacts ---');
    const fs = require('fs');
    const path = require('path');
    const contractPath = path.join(__dirname, '../contracts/soroban_kpay/src/lib.rs');

    if (fs.existsSync(contractPath)) {
      console.log('✅ Soroban smart contract source verified at contracts/soroban_kpay/src/lib.rs');
    } else {
      console.error('❌ Contract file not found at:', contractPath);
      process.exit(1);
    }

    console.log('\nReady for deployment.');
  } catch (err) {
    console.error('Environment check failed:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  verifyEnvironment();
}

module.exports = { verifyEnvironment };
