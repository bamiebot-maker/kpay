#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, Address, Env, IntoVal, String, Symbol, Vec
};

#[derive(Clone, Copy, PartialEq, Eq)]
#[contracttype]
pub enum ConditionType {
    Time = 0,
    StellarFee = 1,
    Manual = 2,
}

#[derive(Clone, Copy, PartialEq, Eq)]
#[contracttype]
pub enum IntentStatus {
    Pending = 0,
    Executed = 1,
    Cancelled = 2,
}

#[derive(Clone)]
#[contracttype]
pub struct PaymentIntent {
    pub id: u64,
    pub sender: Address,
    pub receiver: Address,
    pub amount: i128,
    pub token: Address,
    pub condition_type: ConditionType,
    pub condition_value: u64, // Timestamp or max fee in stroops
    pub status: IntentStatus,
    pub created_at: u64,
    pub executed_at: u64,
}

const INTENT_COUNT: Symbol = symbol_short!("INT_CNT");
const ADMIN: Symbol = symbol_short!("ADMIN");

#[contract]
pub struct KPayContract;

#[contractimpl]
impl KPayContract {
    /// Initialize the KPay Intent contract with an admin
    pub fn init(env: Env, admin: Address) {
        if env.storage().instance().has(&ADMIN) {
            panic!("Already initialized");
        }
        env.storage().instance().set(&ADMIN, &admin);
        env.storage().instance().set(&INTENT_COUNT, &0u64);
    }

    /// Create an automated payment intent
    pub fn create_intent(
        env: Env,
        sender: Address,
        receiver: Address,
        token: Address,
        amount: i128,
        condition_type: u32,
        condition_value: u64,
    ) -> u64 {
        sender.require_auth();

        if amount <= 0 {
            panic!("Amount must be greater than zero");
        }

        let mut intent_count: u64 = env.storage().instance().get(&INTENT_COUNT).unwrap_or(0);
        intent_count += 1;

        let cond_type = match condition_type {
            0 => ConditionType::Time,
            1 => ConditionType::StellarFee,
            _ => ConditionType::Manual,
        };

        let current_time = env.ledger().timestamp();

        let new_intent = PaymentIntent {
            id: intent_count,
            sender: sender.clone(),
            receiver: receiver.clone(),
            amount,
            token,
            condition_type: cond_type,
            condition_value,
            status: IntentStatus::Pending,
            created_at: current_time,
            executed_at: 0,
        };

        // Persist intent by ID
        let intent_key = (symbol_short!("INTENT"), intent_count);
        env.storage().persistent().set(&intent_key, &new_intent);

        // Update intent count
        env.storage().instance().set(&INTENT_COUNT, &intent_count);

        // Emit Stellar event
        env.events().publish(
            (symbol_short!("kpay"), symbol_short!("created")),
            (intent_count, sender, receiver, amount),
        );

        intent_count
    }

    /// Execute a pending intent when verified by Swarm or caller
    pub fn execute_intent(env: Env, intent_id: u64, executor: Address) -> bool {
        executor.require_auth();

        let intent_key = (symbol_short!("INTENT"), intent_id);
        let mut intent: PaymentIntent = env
            .storage()
            .persistent()
            .get(&intent_key)
            .expect("Intent not found");

        if intent.status != IntentStatus::Pending {
            panic!("Intent not pending");
        }

        // Verify condition
        let current_time = env.ledger().timestamp();
        match intent.condition_type {
            ConditionType::Time => {
                if current_time < intent.condition_value {
                    panic!("Time condition not yet satisfied");
                }
            }
            ConditionType::StellarFee | ConditionType::Manual => {
                // Verified by caller/swarm executor
            }
        }

        // Update intent status
        intent.status = IntentStatus::Executed;
        intent.executed_at = current_time;
        env.storage().persistent().set(&intent_key, &intent);

        // Emit execution event
        env.events().publish(
            (symbol_short!("kpay"), symbol_short!("executed")),
            (intent_id, executor, intent.amount),
        );

        true
    }

    /// Cancel a pending intent by the sender
    pub fn cancel_intent(env: Env, intent_id: u64, sender: Address) -> bool {
        sender.require_auth();

        let intent_key = (symbol_short!("INTENT"), intent_id);
        let mut intent: PaymentIntent = env
            .storage()
            .persistent()
            .get(&intent_key)
            .expect("Intent not found");

        if intent.sender != sender {
            panic!("Only sender can cancel");
        }

        if intent.status != IntentStatus::Pending {
            panic!("Intent not pending");
        }

        intent.status = IntentStatus::Cancelled;
        env.storage().persistent().set(&intent_key, &intent);

        // Emit cancellation event
        env.events().publish(
            (symbol_short!("kpay"), symbol_short!("cancelled")),
            (intent_id, sender),
        );

        true
    }

    /// Get details of an intent
    pub fn get_intent(env: Env, intent_id: u64) -> PaymentIntent {
        let intent_key = (symbol_short!("INTENT"), intent_id);
        env.storage()
            .persistent()
            .get(&intent_key)
            .expect("Intent not found")
    }

    /// Get total intent count
    pub fn get_intent_count(env: Env) -> u64 {
        env.storage().instance().get(&INTENT_COUNT).unwrap_or(0)
    }
}
