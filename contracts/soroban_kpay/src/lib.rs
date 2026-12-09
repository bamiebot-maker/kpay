#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, token, Address, Env, Symbol,
};

const DAY_IN_LEDGERS: u32 = 17280;
const INSTANCE_BUMP_AMOUNT: u32 = 7 * DAY_IN_LEDGERS;
const INSTANCE_LIFETIME_THRESHOLD: u32 = DAY_IN_LEDGERS;
const PERSISTENT_BUMP_AMOUNT: u32 = 30 * DAY_IN_LEDGERS;
const PERSISTENT_LIFETIME_THRESHOLD: u32 = 7 * DAY_IN_LEDGERS;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[contracttype]
pub enum ConditionType {
    Time = 0,
    StellarFee = 1,
    Manual = 2,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[contracttype]
pub enum IntentStatus {
    Pending = 0,
    Executed = 1,
    Cancelled = 2,
}

#[derive(Clone, Debug, PartialEq, Eq)]
#[contracttype]
pub struct PaymentIntent {
    pub id: u64,
    pub sender: Address,
    pub receiver: Address,
    pub amount: i128,
    pub token: Address,
    pub condition_type: ConditionType,
    pub condition_value: u64, // Unix timestamp or max fee in stroops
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
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
    }

    /// Create an automated payment intent and escrow tokens inside the contract via SAC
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

        // Extend contract instance TTL under Soroban Protocol 21 archival rules
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);

        // Lock escrowed funds in this contract via Stellar Asset Contract (SAC)
        let token_client = token::Client::new(&env, &token);
        token_client.transfer(&sender, &env.current_contract_address(), &amount);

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

        // Persist intent by ID with TTL bump
        let intent_key = (symbol_short!("INTENT"), intent_count);
        env.storage().persistent().set(&intent_key, &new_intent);
        env.storage().persistent().extend_ttl(
            &intent_key,
            PERSISTENT_LIFETIME_THRESHOLD,
            PERSISTENT_BUMP_AMOUNT,
        );

        // Update intent count
        env.storage().instance().set(&INTENT_COUNT, &intent_count);

        // Emit Stellar event
        env.events().publish(
            (symbol_short!("kpay"), symbol_short!("created")),
            (intent_count, sender, receiver, amount),
        );

        intent_count
    }

    /// Execute a pending intent and release escrowed funds to receiver
    pub fn execute_intent(env: Env, intent_id: u64, executor: Address) -> bool {
        executor.require_auth();

        env.storage()
            .instance()
            .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);

        let intent_key = (symbol_short!("INTENT"), intent_id);
        let mut intent: PaymentIntent = env
            .storage()
            .persistent()
            .get(&intent_key)
            .expect("Intent not found");

        if intent.status != IntentStatus::Pending {
            panic!("Intent not pending");
        }

        // Verify execution condition
        let current_time = env.ledger().timestamp();
        match intent.condition_type {
            ConditionType::Time => {
                if current_time < intent.condition_value {
                    panic!("Time condition not yet satisfied");
                }
            }
            ConditionType::StellarFee => {
                // Only sender or designated contract admin may attest off-ledger fee condition
                let admin: Option<Address> = env.storage().instance().get(&ADMIN);
                let is_sender = executor == intent.sender;
                let is_admin = admin.map_or(false, |a| a == executor);
                if !is_sender && !is_admin {
                    panic!("Unauthorized fee condition executor");
                }
            }
            ConditionType::Manual => {
                if executor != intent.sender {
                    panic!("Only sender can trigger manual intent");
                }
            }
        }

        // Update intent status before token transfer
        intent.status = IntentStatus::Executed;
        intent.executed_at = current_time;
        env.storage().persistent().set(&intent_key, &intent);
        env.storage().persistent().extend_ttl(
            &intent_key,
            PERSISTENT_LIFETIME_THRESHOLD,
            PERSISTENT_BUMP_AMOUNT,
        );

        // Release escrowed tokens from contract to recipient
        let token_client = token::Client::new(&env, &intent.token);
        token_client.transfer(&env.current_contract_address(), &intent.receiver, &intent.amount);

        // Emit execution event
        env.events().publish(
            (symbol_short!("kpay"), symbol_short!("executed")),
            (intent_id, executor, intent.amount),
        );

        true
    }

    /// Cancel a pending intent by the sender and refund escrowed tokens
    pub fn cancel_intent(env: Env, intent_id: u64, sender: Address) -> bool {
        sender.require_auth();

        env.storage()
            .instance()
            .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);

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
        env.storage().persistent().extend_ttl(
            &intent_key,
            PERSISTENT_LIFETIME_THRESHOLD,
            PERSISTENT_BUMP_AMOUNT,
        );

        // Refund escrowed tokens back to sender
        let token_client = token::Client::new(&env, &intent.token);
        token_client.transfer(&env.current_contract_address(), &intent.sender, &intent.amount);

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

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::testutils::{Address as _, Ledger};
    use soroban_sdk::{token, Address, Env};

    fn setup_token<'a>(
        env: &Env,
        admin: &Address,
    ) -> (Address, token::Client<'a>, token::StellarAssetClient<'a>) {
        let sac = env.register_stellar_asset_contract_v2(admin.clone());
        let token_addr = sac.address();
        let client = token::Client::new(env, &token_addr);
        let admin_client = token::StellarAssetClient::new(env, &token_addr);
        (token_addr, client, admin_client)
    }

    #[test]
    fn test_create_and_execute_time_locked_escrow() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let (token_addr, token_client, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &1000);
        client.init(&admin);

        env.ledger().with_mut(|li| {
            li.timestamp = 100;
        });

        let intent_id = client.create_intent(&sender, &receiver, &token_addr, &250, &0, &200);
        assert_eq!(intent_id, 1);
        assert_eq!(token_client.balance(&sender), 750);
        assert_eq!(token_client.balance(&contract_id), 250);

        // Advance ledger past unlock timestamp
        env.ledger().with_mut(|li| {
            li.timestamp = 205;
        });

        let ok = client.execute_intent(&intent_id, &admin);
        assert!(ok);
        assert_eq!(token_client.balance(&contract_id), 0);
        assert_eq!(token_client.balance(&receiver), 250);

        let saved = client.get_intent(&intent_id);
        assert_eq!(saved.status, IntentStatus::Executed);
    }

    #[test]
    fn test_cancel_intent_refunds_escrow() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let (token_addr, token_client, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &500);
        client.init(&admin);

        let intent_id = client.create_intent(&sender, &receiver, &token_addr, &300, &2, &0);
        assert_eq!(token_client.balance(&sender), 200);
        assert_eq!(token_client.balance(&contract_id), 300);

        let cancelled = client.cancel_intent(&intent_id, &sender);
        assert!(cancelled);
        assert_eq!(token_client.balance(&sender), 500);
        assert_eq!(token_client.balance(&contract_id), 0);
    }

    #[test]
    #[should_panic(expected = "Time condition not yet satisfied")]
    fn test_execute_before_timelock_panics() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let (token_addr, _, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &500);
        client.init(&admin);

        env.ledger().with_mut(|li| {
            li.timestamp = 100;
        });

        let intent_id = client.create_intent(&sender, &receiver, &token_addr, &100, &0, &500);
        client.execute_intent(&intent_id, &admin);
    }

    #[test]
    #[should_panic(expected = "Unauthorized fee condition executor")]
    fn test_unauthorized_stellar_fee_executor_panics() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let third_party = Address::generate(&env);
        let (token_addr, _, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &500);
        client.init(&admin);

        // condition_type = 1 => ConditionType::StellarFee
        let intent_id = client.create_intent(&sender, &receiver, &token_addr, &200, &1, &100);
        client.execute_intent(&intent_id, &third_party);
    }

    #[test]
    fn test_stellar_fee_executor_allows_admin_and_sender() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let (token_addr, token_client, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &1000);
        client.init(&admin);

        let id1 = client.create_intent(&sender, &receiver, &token_addr, &150, &1, &100);
        assert!(client.execute_intent(&id1, &admin));

        let id2 = client.create_intent(&sender, &receiver, &token_addr, &250, &1, &100);
        assert!(client.execute_intent(&id2, &sender));

        assert_eq!(token_client.balance(&receiver), 400);
        assert_eq!(token_client.balance(&contract_id), 0);
    }

    #[test]
    #[should_panic(expected = "Only sender can trigger manual intent")]
    fn test_unauthorized_manual_executor_third_party_panics() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let third_party = Address::generate(&env);
        let (token_addr, _, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &500);
        client.init(&admin);

        // condition_type = 2 => ConditionType::Manual
        let intent_id = client.create_intent(&sender, &receiver, &token_addr, &200, &2, &0);
        client.execute_intent(&intent_id, &third_party);
    }

    #[test]
    #[should_panic(expected = "Only sender can trigger manual intent")]
    fn test_unauthorized_manual_executor_admin_panics() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let (token_addr, _, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &500);
        client.init(&admin);

        let intent_id = client.create_intent(&sender, &receiver, &token_addr, &200, &2, &0);
        client.execute_intent(&intent_id, &admin);
    }

    #[test]
    #[should_panic(expected = "Amount must be greater than zero")]
    fn test_create_intent_zero_amount_panics() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let (token_addr, _, _) = setup_token(&env, &admin);

        client.init(&admin);
        client.create_intent(&sender, &receiver, &token_addr, &0, &2, &0);
    }

    #[test]
    #[should_panic(expected = "Amount must be greater than zero")]
    fn test_create_intent_negative_amount_panics() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let (token_addr, _, _) = setup_token(&env, &admin);

        client.init(&admin);
        client.create_intent(&sender, &receiver, &token_addr, &-50, &2, &0);
    }

    #[test]
    #[should_panic(expected = "Only sender can cancel")]
    fn test_non_sender_cancel_intent_panics() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register_contract(None, KPayContract);
        let client = KPayContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let sender = Address::generate(&env);
        let receiver = Address::generate(&env);
        let intruder = Address::generate(&env);
        let (token_addr, _, token_admin) = setup_token(&env, &admin);

        token_admin.mint(&sender, &500);
        client.init(&admin);

        let intent_id = client.create_intent(&sender, &receiver, &token_addr, &300, &2, &0);
        client.cancel_intent(&intent_id, &intruder);
    }
}
