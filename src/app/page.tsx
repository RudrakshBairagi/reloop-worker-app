'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkerStore } from '@/lib/store';
import { WorkerDBService, SmartBagData } from '@/lib/db';
import Link from 'next/link';
import { Html5Qrcode } from 'html5-qrcode';

export default function ScanPage() {
  const router = useRouter();
  const { session, cart, scanBag, getTodayStats } = useWorkerStore();
  const stats = getTodayStats();

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scannedBag, setScannedBag] = useState<SmartBagData | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [manualInput, setManualInput] = useState('');

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const scannerInitialized = useRef(false);

  useEffect(() => {
    if (!session) {
      router.push('/login');
    }
  }, [session, router]);

  // Initialize camera scanner when scanning state becomes true
  useEffect(() => {
    if (!scanning || scannedBag) return;

    const initScanner = async () => {
      await new Promise(resolve => setTimeout(resolve, 100));

      const qrReaderEl = document.getElementById('qr-reader-worker');
      if (!qrReaderEl) {
        console.error('qr-reader-worker element not found');
        setCameraError('Scanner element not found. Please try again.');
        setScanning(false);
        return;
      }

      try {
        const html5QrCode = new Html5Qrcode('qr-reader-worker');
        html5QrCodeRef.current = html5QrCode;

        const config = {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0
        };

        await html5QrCode.start(
          { facingMode: 'environment' },
          config,
          async (decodedText) => {
            // Success - stop scanning and look up the bag
            html5QrCode.stop().then(() => {
              scannerInitialized.current = false;
            }).catch(err => console.error('Error stopping:', err));

            setScanning(false);
            // Don't uppercase JSON QR codes (trade pickups)
            const qrValue = decodedText.startsWith('{') ? decodedText : decodedText.toUpperCase();
            await handleQRCodeScanned(qrValue);
          },
          () => {
            // Scanning error (happens every frame without QR)
          }
        );

        scannerInitialized.current = true;

      } catch (err: any) {
        console.error('Camera error:', err);
        setCameraError(err.message || 'Failed to access camera. Please check permissions.');
        setScanning(false);
      }
    };

    initScanner();
  }, [scanning, scannedBag]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (html5QrCodeRef.current && scannerInitialized.current) {
        html5QrCodeRef.current.stop().catch(err => console.error('Error stopping scanner:', err));
      }
    };
  }, []);

  const handleQRCodeScanned = async (qrCode: string) => {
    setLookingUp(true);
    setCameraError('');

    try {
      // Check if this is a trade pickup QR (JSON format)
      if (qrCode.startsWith('{') && qrCode.includes('"type"')) {
        try {
          const qrData = JSON.parse(qrCode);

          if (qrData.type === 'pickup') {
            // This is a marketplace trade pickup QR
            const result = await WorkerDBService.processTradePickup(
              qrData.tradeId,
              qrData.listingId,
              qrData.buyerId,
              qrData.sellerId,
              qrData.amount,
              session?.workerId || 'worker'
            );

            if (!result.success) {
              setCameraError(result.error || 'Failed to process trade');
              setLookingUp(false);
              return;
            }

            // Show success for trade pickup
            alert(`✅ Trade Complete!\n\n${qrData.amount} coins transferred from ${result.buyerName} to ${result.sellerName}.\n\nItem: ${qrData.listingTitle}`);
            setLookingUp(false);
            return;
          }
        } catch (parseError) {
          // Not valid JSON, treat as SmartBag QR
          console.log('Not a trade QR, trying as SmartBag...');
        }
      }

      // Standard SmartBag QR code handling
      const bag = await WorkerDBService.getSmartBagByQRCode(qrCode);

      if (!bag) {
        setCameraError(`No bag found with QR code: ${qrCode}`);
        setLookingUp(false);
        return;
      }

      if (bag.status === 'processed') {
        setCameraError('This bag has already been processed.');
        setLookingUp(false);
        return;
      }

      if (bag.status === 'registered') {
        setCameraError('This bag is not marked as filled yet. Student needs to mark it as filled first.');
        setLookingUp(false);
        return;
      }

      setScannedBag(bag);
    } catch (error) {
      console.error('Error looking up bag:', error);
      setCameraError('Failed to look up. Please try again.');
    } finally {
      setLookingUp(false);
    }
  };

  const handleManualSubmit = async () => {
    if (!manualInput.trim()) return;
    await handleQRCodeScanned(manualInput.trim().toUpperCase());
    setManualInput('');
  };

  const startScanning = () => {
    setCameraError('');
    setScannedBag(null);
    setScanning(true);
  };

  const addBagToCart = () => {
    if (scannedBag) {
      scanBag({
        qrCode: scannedBag.qrCode,
        bagId: scannedBag.id,
        studentId: scannedBag.ownerId,
        studentName: scannedBag.ownerName,
        status: scannedBag.status,
      });
      setScannedBag(null);
      router.push('/estimate');
    }
  };

  if (!session) return null;

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between p-4 border-b border-gray-800">
        <div>
          <h1 className="font-bold">{session.zone}</h1>
          <p className="text-xs text-gray-500">{session.workerName}</p>
        </div>
        <Link
          href="/cart"
          className="relative bg-[var(--surface-2)] px-4 py-2 rounded-xl flex items-center gap-2"
        >
          <span className="material-symbols-outlined">shopping_cart</span>
          <span className="font-bold">{cart.length}</span>
          {cart.length > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-[var(--primary)] text-black text-xs font-bold rounded-full flex items-center justify-center">
              {cart.length}
            </span>
          )}
        </Link>
      </header>

      {/* Stats Bar */}
      <div className="flex justify-around p-3 bg-[var(--surface)] border-b border-gray-800">
        <div className="text-center">
          <p className="text-lg font-bold text-[var(--primary)]">{stats.bags}</p>
          <p className="text-[10px] text-gray-500 uppercase">Bags</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold">{stats.weight.toFixed(1)}</p>
          <p className="text-[10px] text-gray-500 uppercase">kg</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold text-[var(--primary)]">{stats.coins}</p>
          <p className="text-[10px] text-gray-500 uppercase">Coins</p>
        </div>
        <Link
          href="/prices"
          className="text-center hover:bg-gray-800 px-2 py-1 rounded-lg transition-colors"
        >
          <p className="text-lg">💰</p>
          <p className="text-[10px] text-gray-500 uppercase">Prices</p>
        </Link>
      </div>

      {/* Camera / Scanned Bag Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4">

        {/* Loading State */}
        {lookingUp && (
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-400">Looking up bag...</p>
          </div>
        )}

        {/* Scanned Bag Info */}
        {scannedBag && !lookingUp && (
          <div className="w-full max-w-xs">
            <div className="bg-[var(--surface)] rounded-2xl p-4 border border-gray-700 mb-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 bg-[var(--primary)] rounded-full flex items-center justify-center">
                  <span className="material-symbols-outlined text-black text-2xl">person</span>
                </div>
                <div>
                  <p className="font-bold">{scannedBag.ownerName}</p>
                  <p className="text-xs text-gray-500">QR: {scannedBag.qrCode}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="bg-[var(--surface-2)] rounded-lg p-2">
                  <p className="text-gray-500 text-xs">Status</p>
                  <p className="font-bold capitalize">{scannedBag.status}</p>
                </div>
                <div className="bg-[var(--surface-2)] rounded-lg p-2">
                  <p className="text-gray-500 text-xs">Est. Weight</p>
                  <p className="font-bold">{scannedBag.estimatedWeight || '?'} kg</p>
                </div>
              </div>
            </div>

            <button
              onClick={addBagToCart}
              className="btn-primary w-full text-lg"
            >
              <span className="material-symbols-outlined">add_shopping_cart</span>
              Add to Cart
            </button>

            <button
              onClick={() => setScannedBag(null)}
              className="w-full mt-2 py-2 text-gray-400 text-sm"
            >
              Scan Different Bag
            </button>
          </div>
        )}

        {/* Camera View */}
        {!scannedBag && !lookingUp && (
          <>
            <div className="w-full aspect-square max-w-xs bg-[var(--surface)] rounded-3xl border-2 border-dashed border-gray-600 overflow-hidden flex flex-col items-center justify-center">
              {scanning ? (
                <div id="qr-reader-worker" className="w-full h-full" style={{ border: 'none' }}></div>
              ) : (
                <>
                  <span className="material-symbols-outlined text-8xl text-gray-600">qr_code_scanner</span>
                  <p className="text-gray-500 text-center px-4 mt-2">
                    Point camera at bag QR code
                  </p>
                </>
              )}
            </div>

            {/* Camera Error */}
            {cameraError && (
              <div className="w-full max-w-xs bg-red-900/30 border border-red-500 rounded-xl p-3">
                <p className="text-sm text-red-400">{cameraError}</p>
              </div>
            )}

            {/* Scan Button */}
            {!scanning && (
              <button
                onClick={startScanning}
                className="btn-primary w-full max-w-xs text-lg"
              >
                <span className="material-symbols-outlined">photo_camera</span>
                Start Scanning
              </button>
            )}

            {scanning && (
              <button
                onClick={() => {
                  if (html5QrCodeRef.current) {
                    html5QrCodeRef.current.stop().catch(console.error);
                  }
                  setScanning(false);
                }}
                className="w-full max-w-xs py-3 bg-gray-700 text-white rounded-xl font-bold"
              >
                Stop Scanning
              </button>
            )}

            {/* Manual Input */}
            <div className="w-full max-w-xs mt-4">
              <p className="text-xs text-gray-500 text-center mb-2">Or enter QR code manually</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="e.g. RELOOP-A1B2C"
                  className="flex-1 px-4 py-3 bg-[var(--surface)] border border-gray-600 rounded-xl text-white placeholder:text-gray-500"
                />
                <button
                  onClick={handleManualSubmit}
                  disabled={!manualInput.trim()}
                  className="px-4 py-3 bg-[var(--primary)] text-black font-bold rounded-xl disabled:opacity-50"
                >
                  Go
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Cart Button - Fixed Bottom */}
      {cart.length > 0 && (
        <div className="p-4 border-t border-gray-800 bg-[var(--surface)]">
          <Link href="/cart" className="btn-primary w-full">
            <span className="material-symbols-outlined">shopping_cart</span>
            View Cart ({cart.length} bags • {cart.reduce((s, i) => s + i.coins, 0)} coins)
          </Link>
        </div>
      )}
    </div>
  );
}
