'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkerStore } from '@/lib/store';
import { MaterialType, MATERIAL_LABELS } from '@/types';
import { calculateBagCoins, getCoinsForCategory } from '@/lib/scrap-prices';
import { formatRupeeValue } from '@/lib/eco-coins';

interface MaterialEntry {
    material: MaterialType;
    weight: number;
}

export default function EstimatePage() {
    const router = useRouter();
    const { session, lastScanned, addToCart } = useWorkerStore();

    const [entries, setEntries] = useState<MaterialEntry[]>([]);
    const [currentMaterial, setCurrentMaterial] = useState<MaterialType | null>(null);
    const [currentWeight, setCurrentWeight] = useState(1);

    useEffect(() => {
        if (!session) {
            router.push('/login');
            return;
        }
        if (!lastScanned) {
            router.push('/');
        }
    }, [session, lastScanned, router]);

    const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
    // Calculate coins based on material types (market-based pricing)
    const materials = entries.map(e => e.material);
    const { coins: totalCoins } = calculateBagCoins(totalWeight, materials);

    const handleMaterialSelect = (material: MaterialType) => {
        setCurrentMaterial(material);
        setCurrentWeight(1); // Reset slider
    };

    const handleAddEntry = () => {
        if (!currentMaterial) return;

        // Check if material already exists, update weight
        const existing = entries.find(e => e.material === currentMaterial);
        if (existing) {
            setEntries(entries.map(e =>
                e.material === currentMaterial
                    ? { ...e, weight: e.weight + currentWeight }
                    : e
            ));
        } else {
            setEntries([...entries, { material: currentMaterial, weight: currentWeight }]);
        }

        setCurrentMaterial(null);
        setCurrentWeight(1);
    };

    const handleRemoveEntry = (material: MaterialType) => {
        setEntries(entries.filter(e => e.material !== material));
    };

    const handleAddToCart = () => {
        if (entries.length === 0) return;

        // Combine all materials into one cart entry
        const materials = entries.map(e => e.material);
        addToCart(totalWeight, materials);
        router.push('/');
    };

    const handleCancel = () => {
        router.push('/');
    };

    // Haptic on slider
    const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newWeight = parseFloat(e.target.value);
        if (Math.abs(newWeight - Math.round(newWeight)) < 0.1 && 'vibrate' in navigator) {
            navigator.vibrate(10);
        }
        setCurrentWeight(newWeight);
    };

    if (!session || !lastScanned) return null;

    return (
        <div className="flex-1 flex flex-col">
            {/* Header */}
            <header className="flex items-center gap-4 p-4 border-b border-gray-800">
                <button onClick={handleCancel} className="p-2">
                    <span className="material-symbols-outlined">close</span>
                </button>
                <h1 className="text-lg font-bold flex-1">Add Items from Bag</h1>
            </header>

            <div className="flex-1 flex flex-col p-4 gap-4 overflow-auto">
                {/* Scanned Bag Info */}
                <div className="card flex items-center gap-3">
                    <div className="w-10 h-10 bg-[var(--primary)]/20 rounded-xl flex items-center justify-center">
                        <span className="material-symbols-outlined text-[var(--primary)] text-xl">inventory_2</span>
                    </div>
                    <div className="flex-1">
                        <p className="font-bold">{lastScanned.studentName}</p>
                        <p className="text-xs text-gray-500">QR: {lastScanned.qrCode}</p>
                    </div>
                </div>

                {/* Added Items */}
                {entries.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-xs text-gray-500 uppercase">Items in this bag</p>
                        {entries.map((entry) => (
                            <div key={entry.material} className="card flex items-center gap-3 py-3">
                                <span className="text-2xl">{MATERIAL_LABELS[entry.material].emoji}</span>
                                <div className="flex-1">
                                    <p className="font-bold">{MATERIAL_LABELS[entry.material].label}</p>
                                    <p className="text-xs text-gray-500">{entry.weight.toFixed(1)} kg</p>
                                </div>
                                <p className="text-[var(--primary)] font-bold text-sm">+{Math.round(entry.weight * getCoinsForCategory(entry.material))} ({formatRupeeValue(Math.round(entry.weight * getCoinsForCategory(entry.material)))})</p>
                                <button
                                    onClick={() => handleRemoveEntry(entry.material)}
                                    className="p-1 text-gray-500"
                                >
                                    <span className="material-symbols-outlined text-lg">close</span>
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Material Selection */}
                {!currentMaterial ? (
                    <div>
                        <p className="text-xs text-gray-500 uppercase mb-2">Tap to add item type</p>
                        <div className="grid grid-cols-3 gap-2">
                            {(['plastic', 'paper', 'metal', 'organic', 'ewaste', 'glass'] as MaterialType[]).map((m) => {
                                const alreadyAdded = entries.some(e => e.material === m);
                                return (
                                    <button
                                        key={m}
                                        onClick={() => handleMaterialSelect(m)}
                                        className={`py-3 px-2 rounded-xl text-center transition-all ${alreadyAdded
                                            ? 'bg-[var(--primary)]/20 border border-[var(--primary)]'
                                            : 'bg-[var(--surface-2)] border border-gray-700'
                                            }`}
                                    >
                                        <span className="text-xl">{MATERIAL_LABELS[m].emoji}</span>
                                        <p className="text-[10px] font-bold mt-1">{MATERIAL_LABELS[m].label}</p>
                                        {alreadyAdded && <p className="text-[8px] text-[var(--primary)]">Added</p>}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    /* Weight Slider for Selected Material */
                    <div className="card p-4">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <span className="text-2xl">{MATERIAL_LABELS[currentMaterial].emoji}</span>
                                <span className="font-bold">{MATERIAL_LABELS[currentMaterial].label}</span>
                            </div>
                            <button onClick={() => setCurrentMaterial(null)} className="text-gray-500">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>

                        <div className="flex items-center justify-between mb-2">
                            <p className="text-sm text-gray-500">Estimate weight</p>
                            <p className="text-2xl font-black">{currentWeight.toFixed(1)} <span className="text-sm text-gray-500">kg</span></p>
                        </div>

                        <input
                            type="range"
                            min="0.5"
                            max="10"
                            step="0.5"
                            value={currentWeight}
                            onChange={handleSliderChange}
                            className="w-full h-3 bg-gray-700 rounded-full appearance-none cursor-pointer slider-thumb"
                        />
                        <div className="flex justify-between mt-1 px-1 text-[10px] text-gray-600">
                            <span>0.5</span><span>2</span><span>4</span><span>6</span><span>8</span><span>10</span>
                        </div>

                        <button onClick={handleAddEntry} className="btn-primary w-full mt-4">
                            <span className="material-symbols-outlined">add</span>
                            Add {MATERIAL_LABELS[currentMaterial].label}
                        </button>
                    </div>
                )}
            </div>

            {/* Bottom Summary & Actions */}
            <div className="p-4 border-t border-gray-800 bg-[var(--surface)]">
                {entries.length > 0 ? (
                    <>
                        <div className="flex items-center justify-between mb-3">
                            <div>
                                <p className="text-sm text-gray-500">{entries.length} items • {totalWeight.toFixed(1)} kg</p>
                            </div>
                            <p className="text-2xl font-black text-[var(--primary)]">+{totalCoins} ({formatRupeeValue(totalCoins)})</p>
                        </div>
                        <button onClick={handleAddToCart} className="btn-primary w-full">
                            <span className="material-symbols-outlined">add_shopping_cart</span>
                            Add Bag to Cart
                        </button>
                    </>
                ) : (
                    <p className="text-center text-gray-500 py-2">Select items from this bag</p>
                )}
            </div>

            <style jsx>{`
        .slider-thumb::-webkit-slider-thumb {
          appearance: none;
          width: 28px;
          height: 28px;
          background: var(--primary);
          border-radius: 50%;
          cursor: pointer;
        }
        .slider-thumb::-moz-range-thumb {
          width: 28px;
          height: 28px;
          background: var(--primary);
          border-radius: 50%;
          border: none;
        }
      `}</style>
        </div>
    );
}
