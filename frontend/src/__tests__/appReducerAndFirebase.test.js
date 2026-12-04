import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@albedo-link/intent', () => ({ default: {} }));

const mockOnSnapshot = vi.fn();
const mockQuery = vi.fn(() => 'mock-query');
const mockCollection = vi.fn(() => 'mock-collection');
const mockOrderBy = vi.fn(() => 'mock-order');

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({})),
}));

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({})),
  collection: (...args) => mockCollection(...args),
  doc: vi.fn(),
  setDoc: vi.fn(),
  getDocs: vi.fn(),
  updateDoc: vi.fn(),
  onSnapshot: (...args) => mockOnSnapshot(...args),
  query: (...args) => mockQuery(...args),
  orderBy: (...args) => mockOrderBy(...args),
}));

import { appReducer } from '../contexts/AppContext.jsx';
import firebaseService from '../services/firebaseService.js';

const baseState = {
  user: {
    address: null,
    balance: '0 XLM',
    network: 'Stellar Testnet',
    walletType: null,
    secretKey: null,
  },
  isConnected: false,
  recentIntents: [],
  analytics: {
    totalIntents: 0,
    executedIntents: 0,
    cancelledIntents: 0,
    totalVolume: 0,
    averageConfidence: 0,
  },
  networkStats: { tps: 100 },
  marketData: { xlmPrice: 0.12 },
  loading: { wallet: false, intents: false },
};

describe('appReducer state transitions', () => {
  it('handles SET_USER and marks wallet connected when address is present', () => {
    const connected = appReducer(baseState, {
      type: 'SET_USER',
      payload: { address: 'GABC123', balance: '250 XLM', walletType: 'freighter' },
    });
    expect(connected.isConnected).toBe(true);
    expect(connected.user.address).toBe('GABC123');
    expect(connected.user.balance).toBe('250 XLM');

    const cleared = appReducer(connected, {
      type: 'SET_USER',
      payload: { address: null },
    });
    expect(cleared.isConnected).toBe(false);
  });

  it('handles ADD_INTENT with valid amount and fallback zero amount', () => {
    const s1 = appReducer(baseState, {
      type: 'ADD_INTENT',
      payload: { id: 'int-1', amount: '42.5', status: 'pending' },
    });
    expect(s1.recentIntents).toHaveLength(1);
    expect(s1.analytics.totalIntents).toBe(1);
    expect(s1.analytics.totalVolume).toBe(42.5);

    const s2 = appReducer(s1, {
      type: 'ADD_INTENT',
      payload: { id: 'int-2', status: 'pending' },
    });
    expect(s2.recentIntents).toHaveLength(2);
    expect(s2.analytics.totalIntents).toBe(2);
    expect(s2.analytics.totalVolume).toBe(42.5);
  });

  it('handles UPDATE_INTENT for matching and non-matching intent IDs and updates counts', () => {
    const populated = {
      ...baseState,
      recentIntents: [
        { id: 'int-1', status: 'pending', amount: '10' },
        { id: 'int-2', status: 'cancelled', amount: '20' },
      ],
    };

    const updated = appReducer(populated, {
      type: 'UPDATE_INTENT',
      payload: { id: 'int-1', status: 'executed' },
    });

    expect(updated.recentIntents[0].status).toBe('executed');
    expect(updated.recentIntents[1].status).toBe('cancelled');
    expect(updated.analytics.executedIntents).toBe(1);
    expect(updated.analytics.cancelledIntents).toBe(1);
  });

  it('handles SET_MARKET_DATA, SET_INTENTS, SET_ANALYTICS, SET_LOADING, and unknown actions', () => {
    const sMarket = appReducer(baseState, {
      type: 'SET_MARKET_DATA',
      payload: { xlmPrice: 0.25 },
    });
    expect(sMarket.marketData.xlmPrice).toBe(0.25);

    const sIntents = appReducer(sMarket, {
      type: 'SET_INTENTS',
      payload: [{ id: 'int-9', status: 'executed' }],
    });
    expect(sIntents.recentIntents).toHaveLength(1);

    const sAnalytics = appReducer(sIntents, {
      type: 'SET_ANALYTICS',
      payload: { totalIntents: 9, totalVolume: 900 },
    });
    expect(sAnalytics.analytics.totalIntents).toBe(9);

    const sLoading = appReducer(sAnalytics, {
      type: 'SET_LOADING',
      payload: { intents: true },
    });
    expect(sLoading.loading.intents).toBe(true);

    const sDefault = appReducer(sLoading, { type: 'UNKNOWN_ACTION' });
    expect(sDefault).toBe(sLoading);
  });

  it('clears recentIntents and resets analytics counts to zero on DISCONNECT_WALLET', () => {
    const activeState = {
      ...baseState,
      isConnected: true,
      user: {
        address: 'GACTIVE999',
        balance: '500 XLM',
        network: 'Stellar Testnet',
        walletType: 'freighter',
        secretKey: 'SSECRET',
      },
      recentIntents: [
        { id: 'int-1', status: 'executed', amount: '100' },
        { id: 'int-2', status: 'cancelled', amount: '50' },
      ],
      analytics: {
        totalIntents: 2,
        executedIntents: 1,
        cancelledIntents: 1,
        totalVolume: 150,
        averageConfidence: 0.95,
      },
    };

    const disconnected = appReducer(activeState, { type: 'DISCONNECT_WALLET' });
    expect(disconnected.isConnected).toBe(false);
    expect(disconnected.user.address).toBeNull();
    expect(disconnected.user.balance).toBe('0 XLM');
    expect(disconnected.recentIntents).toEqual([]);
    expect(disconnected.analytics).toEqual({
      totalIntents: 0,
      executedIntents: 0,
      cancelledIntents: 0,
      totalVolume: 0,
      averageConfidence: 0,
      gasSaved: '0 Stroops',
    });
    expect(disconnected.networkStats).toEqual(activeState.networkStats);
    expect(disconnected.marketData).toEqual(activeState.marketData);
  });
});

describe('firebaseService.subscribeToIntents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('immediately returns empty array and noop unsubscribe when address is missing', () => {
    const cb = vi.fn();
    const unsub = firebaseService.subscribeToIntents('', cb);
    expect(cb).toHaveBeenCalledWith([]);
    expect(typeof unsub).toBe('function');
    expect(mockOnSnapshot).not.toHaveBeenCalled();
  });

  it('strictly filters Firestore snapshots to records where sender or receiver matches connected address', () => {
    const myAddress = 'GMYWALLET111';
    const otherAddress = 'GSTRANGER222';
    const cb = vi.fn();
    const unsubSpy = vi.fn();

    mockOnSnapshot.mockImplementation((_q, onNext) => {
      onNext({
        docs: [
          { id: '1', data: () => ({ sender: myAddress, receiver: otherAddress, amount: 10 }) },
          { id: '2', data: () => ({ sender: otherAddress, receiver: myAddress, amount: 20 }) },
          { id: '3', data: () => ({ sender: otherAddress, receiver: 'GTHIRD333', amount: 99 }) },
        ],
      });
      return unsubSpy;
    });

    const unsub = firebaseService.subscribeToIntents(myAddress, cb);
    expect(unsub).toBe(unsubSpy);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb).toHaveBeenCalledWith([
      { id: '1', sender: myAddress, receiver: otherAddress, amount: 10 },
      { id: '2', sender: otherAddress, receiver: myAddress, amount: 20 },
    ]);
  });

  it('handles Firestore snapshot error callback and synchronous throw gracefully', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cb = vi.fn();

    mockOnSnapshot.mockImplementation((_q, _onNext, onError) => {
      onError(new Error('permission-denied'));
      return vi.fn();
    });

    firebaseService.subscribeToIntents('GMYWALLET111', cb);
    expect(warnSpy).toHaveBeenCalledWith('Firestore subscription fallback:', 'permission-denied');

    mockOnSnapshot.mockImplementation(() => {
      throw new Error('offline');
    });

    const fallbackUnsub = firebaseService.subscribeToIntents('GMYWALLET111', cb);
    expect(typeof fallbackUnsub).toBe('function');
    warnSpy.mockRestore();
  });
});
