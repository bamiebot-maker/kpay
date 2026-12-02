import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  onSnapshot, 
  query, 
  orderBy,
  updateDoc
} from 'firebase/firestore';

const firebaseConfig = {
  projectId: "kpay-stellar",
  appId: "1:319713789293:web:4cede7658bd879589fc664",
  storageBucket: "kpay-stellar.firebasestorage.app",
  apiKey: "AIzaSyCVd56og3Ef5Q8-AhfdzysyEHrh8DxwHR4",
  authDomain: "kpay-stellar.firebaseapp.com",
  messagingSenderId: "319713789293",
  projectNumber: "319713789293"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

class FirebaseService {
  constructor() {
    this.db = db;
  }

  // Subscribe to real-time intent updates scoped strictly to the connected wallet address
  subscribeToIntents(address, callback) {
    if (!address) {
      callback([]);
      return () => {};
    }
    try {
      const q = query(collection(this.db, 'intents'), orderBy('createdAt', 'desc'));
      return onSnapshot(q, (snapshot) => {
        const allIntents = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        const scoped = allIntents.filter(
          (i) => i.sender === address || i.receiver === address
        );
        callback(scoped);
      }, (error) => {
        console.warn('Firestore subscription fallback:', error.message);
      });
    } catch (e) {
      console.warn('Firestore subscription notice:', e);
      return () => {};
    }
  }

  // Save intent to Firestore
  async saveIntent(intent) {
    try {
      const ref = doc(this.db, 'intents', intent.id);
      await setDoc(ref, intent);
      return { success: true };
    } catch (e) {
      console.warn('Firestore save notice:', e);
      return { success: false, error: e.message };
    }
  }

  // Update intent status (executed, cancelled)
  async updateIntent(id, updates) {
    try {
      const ref = doc(this.db, 'intents', id);
      await updateDoc(ref, updates);
      return { success: true };
    } catch (e) {
      console.warn('Firestore update notice:', e);
      return { success: false, error: e.message };
    }
  }

  // Get all intents
  async getIntents() {
    try {
      const snapshot = await getDocs(collection(this.db, 'intents'));
      return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      return [];
    }
  }
}

export default new FirebaseService();
