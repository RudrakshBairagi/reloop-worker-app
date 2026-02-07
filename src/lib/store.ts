import { create } from 'zustand';
import { MaterialType } from '@/types';
import { calculateBagCoins } from './scrap-prices';
import { WorkerDBService } from './db';

export interface CartItem {
    id: string;
    bagId: string;  // Firebase document ID
    qrCode: string;
    studentId: string;
    studentName: string;
    weight: number;
    materials: MaterialType[];
    coins: number;
    addedAt: Date;
}

export interface ScannedBag {
    qrCode: string;
    bagId: string;
    studentId: string;
    studentName: string;
    status: string;
}

interface WorkerSession {
    workerId: string;
    workerName: string;
    zone: string;
    loginTime: Date;
}

interface ProcessedBag extends CartItem {
    processedAt: Date;
}

interface WorkerStore {
    // Session
    session: WorkerSession | null;
    login: (pin: string) => boolean;
    logout: () => void;

    // Cart
    cart: CartItem[];
    lastScanned: ScannedBag | null;

    // Actions
    scanBag: (bag: ScannedBag) => void;
    addToCart: (weight: number, materials: MaterialType[]) => void;
    removeFromCart: (id: string) => void;
    processAll: () => Promise<boolean>;
    clearCart: () => void;
    clearLastScanned: () => void;

    // History
    processedToday: ProcessedBag[];
    getTodayStats: () => { bags: number; weight: number; coins: number };
}

// Valid worker PINs (in production, this would be from Firebase)
const VALID_PINS: Record<string, { name: string; zone: string }> = {
    '1234': { name: 'Worker 1', zone: 'ReLoop Zone A' },
    '5678': { name: 'Worker 2', zone: 'ReLoop Zone B' },
    '0000': { name: 'Demo Worker', zone: 'Demo Zone' },
};

export const useWorkerStore = create<WorkerStore>((set, get) => ({
    session: null,
    cart: [],
    lastScanned: null,
    processedToday: [],

    login: (pin: string) => {
        const worker = VALID_PINS[pin];
        if (worker) {
            set({
                session: {
                    workerId: `worker-${pin}`,
                    workerName: worker.name,
                    zone: worker.zone,
                    loginTime: new Date(),
                },
            });
            return true;
        }
        return false;
    },

    logout: () => {
        set({ session: null, cart: [], lastScanned: null });
    },

    // Store scanned bag info from Firebase
    scanBag: (bag: ScannedBag) => {
        set({ lastScanned: bag });
    },

    clearLastScanned: () => {
        set({ lastScanned: null });
    },

    // Add scanned item to cart with weight and materials
    addToCart: (weight: number, materials: MaterialType[]) => {
        const { lastScanned, cart } = get();
        if (!lastScanned) return;

        const { coins } = calculateBagCoins(weight, materials);
        const newItem: CartItem = {
            id: `cart-${Date.now()}`,
            bagId: lastScanned.bagId,
            qrCode: lastScanned.qrCode,
            studentId: lastScanned.studentId,
            studentName: lastScanned.studentName,
            weight,
            materials,
            coins,
            addedAt: new Date(),
        };

        set({
            cart: [...cart, newItem],
            lastScanned: null,
        });
    },

    removeFromCart: (id: string) => {
        set((state) => ({
            cart: state.cart.filter((item) => item.id !== id),
        }));
    },

    // Process all bags in cart - update Firebase and award coins
    processAll: async () => {
        const { cart, processedToday, session } = get();
        if (!session || cart.length === 0) return false;

        const now = new Date();
        let allSuccess = true;

        for (const item of cart) {
            try {
                const result = await WorkerDBService.processBag(
                    item.bagId,
                    item.studentId,
                    item.weight,
                    item.materials,
                    session.workerId
                );

                if (!result.success) {
                    allSuccess = false;
                    console.error(`Failed to process bag ${item.qrCode}`);
                }
            } catch (error) {
                console.error(`Error processing bag ${item.qrCode}:`, error);
                allSuccess = false;
            }
        }

        const processed: ProcessedBag[] = cart.map((item) => ({
            ...item,
            processedAt: now,
        }));

        set({
            cart: [],
            processedToday: [...processed, ...processedToday],
        });

        return allSuccess;
    },

    clearCart: () => {
        set({ cart: [], lastScanned: null });
    },

    getTodayStats: () => {
        const { processedToday, cart } = get();
        const allItems = [...processedToday, ...cart];

        return {
            bags: allItems.length,
            weight: allItems.reduce((sum, item) => sum + item.weight, 0),
            coins: allItems.reduce((sum, item) => sum + item.coins, 0),
        };
    },
}));
