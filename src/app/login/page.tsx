'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkerStore } from '@/lib/store';

export default function LoginPage() {
    const router = useRouter();
    const { login } = useWorkerStore();
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');

    const handlePinInput = (digit: string) => {
        if (pin.length < 4) {
            const newPin = pin + digit;
            setPin(newPin);
            setError('');

            // Auto-submit when 4 digits entered
            if (newPin.length === 4) {
                const success = login(newPin);
                if (success) {
                    router.push('/');
                } else {
                    setError('Invalid PIN');
                    setPin('');
                }
            }
        }
    };

    const handleBackspace = () => {
        setPin(pin.slice(0, -1));
        setError('');
    };

    const handleClear = () => {
        setPin('');
        setError('');
    };

    return (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
            {/* Logo/Title */}
            <div className="mb-8 text-center">
                <div className="w-20 h-20 bg-[var(--primary)] rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <span className="material-symbols-outlined text-black text-4xl">recycling</span>
                </div>
                <h1 className="text-2xl font-bold">ReLoop Worker</h1>
                <p className="text-gray-500 mt-1">Enter your PIN to login</p>
            </div>

            {/* PIN Display */}
            <div className="flex gap-4 mb-6">
                {[0, 1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className={`w-16 h-16 rounded-2xl border-2 flex items-center justify-center text-2xl font-bold transition-all ${pin.length > i
                                ? 'bg-[var(--primary)] border-[var(--primary)] text-black'
                                : 'bg-[var(--surface)] border-gray-700'
                            }`}
                    >
                        {pin.length > i ? '•' : ''}
                    </div>
                ))}
            </div>

            {/* Error Message */}
            {error && (
                <p className="text-red-500 mb-4 font-medium">{error}</p>
            )}

            {/* Number Pad */}
            <div className="grid grid-cols-3 gap-3 w-full max-w-xs">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((key) => (
                    <button
                        key={key}
                        onClick={() => {
                            if (key === '⌫') handleBackspace();
                            else if (key === 'C') handleClear();
                            else handlePinInput(key);
                        }}
                        className={`h-16 rounded-2xl text-2xl font-bold transition-all active:scale-95 ${key === 'C'
                                ? 'bg-red-900/50 text-red-400'
                                : key === '⌫'
                                    ? 'bg-gray-800 text-gray-400'
                                    : 'bg-[var(--surface-2)] text-white hover:bg-gray-700'
                            }`}
                    >
                        {key}
                    </button>
                ))}
            </div>

            {/* Demo hint */}
            <p className="text-gray-600 text-sm mt-8">
                Demo PIN: <span className="text-gray-400 font-mono">0000</span>
            </p>
        </div>
    );
}
