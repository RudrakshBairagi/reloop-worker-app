'use client';

import { useRouter } from 'next/navigation';
import { getAllCategoryPrices, CategoryPrice } from '@/lib/scrap-prices';
import { MaterialType } from '@/types';
import { formatRupeeValue } from '@/lib/eco-coins';

const CATEGORY_STYLES: Record<MaterialType, { bg: string; border: string }> = {
    plastic: { bg: 'bg-green-500/20', border: 'border-green-500' },
    paper: { bg: 'bg-blue-500/20', border: 'border-blue-500' },
    metal: { bg: 'bg-amber-500/20', border: 'border-amber-500' },
    organic: { bg: 'bg-emerald-500/20', border: 'border-emerald-500' },
    ewaste: { bg: 'bg-red-500/20', border: 'border-red-500' },
    glass: { bg: 'bg-purple-500/20', border: 'border-purple-500' },
};

export default function PricesPage() {
    const router = useRouter();
    const prices = getAllCategoryPrices();

    return (
        <div className="min-h-screen bg-[var(--background)] pb-24">
            {/* Header */}
            <header className="bg-[var(--surface)] border-b-2 border-gray-800 px-4 py-4">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => router.back()}
                        className="w-10 h-10 rounded-xl bg-gray-800 flex items-center justify-center"
                    >
                        <span className="material-symbols-outlined">arrow_back</span>
                    </button>
                    <div>
                        <h1 className="text-xl font-black">Eco Coin Rates</h1>
                        <p className="text-sm text-gray-400">Based on Pune market prices</p>
                    </div>
                </div>
            </header>

            <div className="p-4 space-y-4">
                {/* Info Card */}
                <div className="bg-gradient-to-r from-primary/30 to-teal-500/30 rounded-2xl p-4 border-2 border-primary">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-primary">info</span>
                        <span className="font-bold">How Rewards Work</span>
                    </div>
                    <p className="text-sm text-gray-300">
                        Eco coins are calculated from current scrap market prices.
                        <span className="font-bold text-primary"> 5 coins = ₹1</span>
                    </p>
                </div>

                {/* Category Grid */}
                <div className="grid grid-cols-2 gap-3">
                    {prices.map((price) => (
                        <CategoryCard key={price.category} price={price} />
                    ))}
                </div>

                {/* Formula Card */}
                <div className="bg-[var(--surface)] rounded-2xl p-4 border-2 border-gray-700 mt-6">
                    <h3 className="font-bold mb-3 flex items-center gap-2">
                        <span className="material-symbols-outlined text-primary">calculate</span>
                        Reward Formula
                    </h3>
                    <div className="bg-gray-800/50 rounded-xl p-3 text-center">
                        <p className="text-lg font-mono">
                            <span className="text-primary font-bold">Coins</span> = Weight (kg) × Rate
                        </p>
                    </div>
                    <p className="text-xs text-gray-400 text-center mt-2">
                        Mixed bags use the average rate of all materials
                    </p>
                </div>

                {/* Footer Note */}
                <div className="mt-4 p-3 bg-gray-800/30 rounded-xl text-center">
                    <p className="text-xs text-gray-500">
                        Prices updated weekly based on Pune market
                    </p>
                    <a
                        href="https://www.recycleinme.com/scrappricelisting/Indian%20Scrap%20Prices"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary font-bold"
                    >
                        Source: RecycleInMe →
                    </a>
                </div>
            </div>
        </div>
    );
}

function CategoryCard({ price }: { price: CategoryPrice }) {
    const style = CATEGORY_STYLES[price.category];

    return (
        <div className={`${style.bg} rounded-2xl p-4 border-2 ${style.border}`}>
            <div className="text-center">
                <span className="text-4xl block mb-2">{price.emoji}</span>
                <h3 className="font-bold text-white">{price.label}</h3>
                <p className="text-xs text-gray-400 mb-3">Avg ₹{price.avgPricePerKg}/kg</p>

                <div className="bg-black/30 rounded-xl py-2 px-3">
                    <span className="text-3xl font-black text-primary">{price.coinsPerKg}</span>
                    <span className="text-primary ml-1">🪙</span>
                    <p className="text-xs text-gray-400">per kg ({formatRupeeValue(price.coinsPerKg)}/kg)</p>
                </div>
            </div>
        </div>
    );
}
