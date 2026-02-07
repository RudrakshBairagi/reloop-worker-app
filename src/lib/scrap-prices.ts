// Scrap prices by material category for worker app
// Average market prices used to calculate eco coin rewards

import { MaterialType, MATERIAL_LABELS } from '@/types';

export interface CategoryPrice {
    category: MaterialType;
    label: string;
    emoji: string;
    avgPricePerKg: number;    // Average INR per kg (market rate)
    coinsPerKg: number;       // Eco coins per kg (reward)
}

// Average prices by category based on Pune market rates
// These averages are used to calculate student rewards
export const CATEGORY_PRICES: CategoryPrice[] = [
    {
        category: 'plastic',
        label: MATERIAL_LABELS.plastic.label,
        emoji: MATERIAL_LABELS.plastic.emoji,
        avgPricePerKg: 22,    // Avg of PET (₹25) + containers (₹18)
        coinsPerKg: 15,
    },
    {
        category: 'paper',
        label: MATERIAL_LABELS.paper.label,
        emoji: MATERIAL_LABELS.paper.emoji,
        avgPricePerKg: 15,    // Avg of newspaper (₹18), cardboard (₹12), books (₹15)
        coinsPerKg: 12,
    },
    {
        category: 'metal',
        label: MATERIAL_LABELS.metal.label,
        emoji: MATERIAL_LABELS.metal.emoji,
        avgPricePerKg: 75,    // Avg of aluminum (₹120) + steel (₹30)
        coinsPerKg: 25,       // High value = high reward
    },
    {
        category: 'organic',
        label: MATERIAL_LABELS.organic.label,
        emoji: MATERIAL_LABELS.organic.emoji,
        avgPricePerKg: 2,     // Compost value
        coinsPerKg: 5,
    },
    {
        category: 'ewaste',
        label: MATERIAL_LABELS.ewaste.label,
        emoji: MATERIAL_LABELS.ewaste.emoji,
        avgPricePerKg: 100,   // Avg e-waste value
        coinsPerKg: 25,       // High value = high reward
    },
    {
        category: 'glass',
        label: MATERIAL_LABELS.glass.label,
        emoji: MATERIAL_LABELS.glass.emoji,
        avgPricePerKg: 3,     // Glass bottle value
        coinsPerKg: 5,
    },
];

// Get coins per kg for a specific material category
export function getCoinsForCategory(category: MaterialType): number {
    const price = CATEGORY_PRICES.find(p => p.category === category);
    return price?.coinsPerKg || 10; // fallback to 10
}

// Calculate coins for a bag based on weight and materials
export function calculateBagCoins(weight: number, materials: MaterialType[]): {
    coins: number;
    breakdown: { category: MaterialType; coinsPerKg: number }[];
} {
    if (materials.length === 0) {
        // Default to 10 coins/kg if no material specified
        return { coins: Math.round(weight * 10), breakdown: [] };
    }

    // Get coin rate for each material
    const breakdown = materials.map(cat => ({
        category: cat,
        coinsPerKg: getCoinsForCategory(cat)
    }));

    // Average the coin rates if multiple materials
    const avgCoinsPerKg = breakdown.reduce((sum, b) => sum + b.coinsPerKg, 0) / breakdown.length;
    const coins = Math.round(weight * avgCoinsPerKg);

    return { coins, breakdown };
}

// Get all category prices for display
export function getAllCategoryPrices(): CategoryPrice[] {
    return CATEGORY_PRICES;
}
