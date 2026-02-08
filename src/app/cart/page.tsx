'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkerStore } from '@/lib/store';
import { MATERIAL_LABELS } from '@/types';
import Link from 'next/link';
import { formatRupeeValue } from '@/lib/eco-coins';

export default function CartPage() {
    const router = useRouter();
    const { session, cart, removeFromCart, processAll, clearCart } = useWorkerStore();
    const [showSuccess, setShowSuccess] = useState(false);
    const [processedCount, setProcessedCount] = useState(0);
    const [processedCoins, setProcessedCoins] = useState(0);

    useEffect(() => {
        if (!session) {
            router.push('/login');
        }
    }, [session, router]);

    const totalWeight = cart.reduce((sum, item) => sum + item.weight, 0);
    const totalCoins = cart.reduce((sum, item) => sum + item.coins, 0);

    const [processing, setProcessing] = useState(false);

    const handleProcessAll = async () => {
        setProcessing(true);
        setProcessedCount(cart.length);
        setProcessedCoins(totalCoins);

        const success = await processAll();

        setProcessing(false);
        setShowSuccess(true);

        setTimeout(() => {
            setShowSuccess(false);
            router.push('/');
        }, 2000);
    };

    if (!session) return null;

    // Success Screen
    if (showSuccess) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4">
                <div className="w-24 h-24 bg-[var(--primary)] rounded-full flex items-center justify-center animate-pulse">
                    <span className="material-symbols-outlined text-5xl text-black">check</span>
                </div>
                <h2 className="text-2xl font-bold">All Processed!</h2>
                <p className="text-4xl font-black text-[var(--primary)]">+{processedCoins} ({formatRupeeValue(processedCoins)})</p>
                <p className="text-gray-500">transferred to {processedCount} students</p>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col">
            {/* Header */}
            <header className="flex items-center gap-4 p-4 border-b border-gray-800">
                <button onClick={() => router.push('/')} className="p-2">
                    <span className="material-symbols-outlined">arrow_back</span>
                </button>
                <h1 className="text-lg font-bold flex-1">Cart</h1>
                {cart.length > 0 && (
                    <button onClick={clearCart} className="text-red-400 text-sm font-bold">
                        Clear
                    </button>
                )}
            </header>

            {/* Cart Items */}
            <div className="flex-1 overflow-auto p-4 space-y-2">
                {cart.length === 0 ? (
                    <div className="text-center py-12">
                        <span className="material-symbols-outlined text-5xl text-gray-600 mb-3">shopping_cart</span>
                        <p className="text-gray-500 mb-4">Cart is empty</p>
                        <Link href="/" className="btn-secondary inline-flex">
                            <span className="material-symbols-outlined">qr_code_scanner</span>
                            Scan Bags
                        </Link>
                    </div>
                ) : (
                    cart.map((item) => (
                        <div key={item.id} className="card">
                            <div className="flex items-center gap-3">
                                <div className="flex flex-wrap gap-1">
                                    {item.materials.map((m, i) => (
                                        <span key={i} className="text-lg">{MATERIAL_LABELS[m].emoji}</span>
                                    ))}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold truncate">{item.studentName}</p>
                                    <p className="text-xs text-gray-500">
                                        {item.weight.toFixed(1)}kg • {item.materials.length} types • {item.qrCode.slice(0, 12)}...
                                    </p>
                                </div>
                                <p className="text-[var(--primary)] font-bold">+{item.coins} ({formatRupeeValue(item.coins)})</p>
                                <button
                                    onClick={() => removeFromCart(item.id)}
                                    className="p-2 text-gray-500 hover:text-red-400"
                                >
                                    <span className="material-symbols-outlined text-xl">close</span>
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Summary & Actions */}
            {cart.length > 0 && (
                <div className="p-4 border-t border-gray-800 bg-[var(--surface)] space-y-4">
                    {/* Summary */}
                    <div className="flex justify-between items-center">
                        <div>
                            <p className="text-sm text-gray-500">{cart.length} bags • {totalWeight.toFixed(1)} kg</p>
                            <p className="text-2xl font-black text-[var(--primary)]">+{totalCoins} ({formatRupeeValue(totalCoins)})</p>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <Link href="/" className="btn-secondary flex-1">
                            <span className="material-symbols-outlined">add</span>
                            Scan More
                        </Link>
                        <button
                            onClick={handleProcessAll}
                            disabled={processing}
                            className="btn-primary flex-1 disabled:opacity-50"
                        >
                            <span className="material-symbols-outlined">
                                {processing ? 'sync' : 'check_circle'}
                            </span>
                            {processing ? 'Processing...' : 'Process All'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
