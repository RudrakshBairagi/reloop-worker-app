// Worker App Types

export interface SmartBag {
    id: string;
    qrCode: string;
    studentId: string;
    studentName: string;
    hostel: string;
    room: string;
    status: 'pending' | 'processing' | 'processed';
    weight?: number;
    materials?: MaterialType[];
    processedAt?: Date;
    processedBy?: string;
    coinsAwarded?: number;
}

export type MaterialType = 'plastic' | 'paper' | 'metal' | 'organic' | 'ewaste' | 'glass';

export interface WorkerSession {
    workerId: string;
    workerName: string;
    zone: string;
    loginTime: Date;
}

export interface DailyStats {
    bagsProcessed: number;
    totalWeight: number;
    studentsRewarded: number;
}

// Coin calculation: 10 coins per kg
export const COINS_PER_KG = 10;

export const MATERIAL_LABELS: Record<MaterialType, { label: string; emoji: string }> = {
    plastic: { label: 'Plastic', emoji: '♻️' },
    paper: { label: 'Paper', emoji: '📄' },
    metal: { label: 'Metal', emoji: '🥫' },
    organic: { label: 'Organic', emoji: '🍂' },
    ewaste: { label: 'E-Waste', emoji: '🔌' },
    glass: { label: 'Glass', emoji: '🫙' },
};

export const WEIGHT_PRESETS = [0.5, 1, 2, 5];
