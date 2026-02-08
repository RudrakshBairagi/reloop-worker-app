import { db } from './firebase';
import {
    collection,
    doc,
    getDoc,
    getDocs,
    updateDoc,
    query,
    where,
    orderBy,
    serverTimestamp,
    addDoc,
    Timestamp
} from 'firebase/firestore';
import { MaterialType } from '@/types';
import { calculateBagCoins } from './scrap-prices';

export interface SmartBagData {
    id: string;
    qrCode: string;
    ownerId: string;
    ownerName: string;
    status: 'registered' | 'filled' | 'collected' | 'processed';
    registeredAt: Date;
    filledAt?: Date;
    collectedAt?: Date;
    processedAt?: Date;
    estimatedWeight?: number;
    actualWeight?: number;
    materials?: MaterialType[];
    coinsAwarded?: number;
    collectedBy?: string;
    processedBy?: string;
}

export const WorkerDBService = {
    // Get smart bag by QR code
    async getSmartBagByQRCode(qrCode: string): Promise<SmartBagData | null> {
        try {
            const bagsRef = collection(db, 'smartBags');
            const q = query(bagsRef, where('qrCode', '==', qrCode));
            const snapshot = await getDocs(q);

            if (snapshot.empty) return null;

            const doc = snapshot.docs[0];
            const data = doc.data();
            return {
                id: doc.id,
                qrCode: data.qrCode,
                ownerId: data.ownerId,
                ownerName: data.ownerName || 'Unknown Student',
                status: data.status,
                registeredAt: data.registeredAt?.toDate() || new Date(),
                filledAt: data.filledAt?.toDate(),
                collectedAt: data.collectedAt?.toDate(),
                processedAt: data.processedAt?.toDate(),
                estimatedWeight: data.estimatedWeight,
                actualWeight: data.actualWeight,
                materials: data.materials,
                coinsAwarded: data.coinsAwarded,
            } as SmartBagData;
        } catch (error) {
            console.error('Error getting smart bag:', error);
            return null;
        }
    },

    // Get all filled bags ready for collection
    async getFilledBags(): Promise<SmartBagData[]> {
        try {
            const bagsRef = collection(db, 'smartBags');
            const q = query(bagsRef, where('status', '==', 'filled'));
            const snapshot = await getDocs(q);

            return snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    qrCode: data.qrCode,
                    ownerId: data.ownerId,
                    ownerName: data.ownerName || 'Unknown Student',
                    status: data.status,
                    registeredAt: data.registeredAt?.toDate() || new Date(),
                    filledAt: data.filledAt?.toDate(),
                    estimatedWeight: data.estimatedWeight,
                } as SmartBagData;
            });
        } catch (error) {
            console.error('Error getting filled bags:', error);
            return [];
        }
    },

    // Mark bag as collected by worker
    async collectBag(bagId: string, workerId: string): Promise<boolean> {
        try {
            const bagRef = doc(db, 'smartBags', bagId);
            await updateDoc(bagRef, {
                status: 'collected',
                collectedAt: serverTimestamp(),
                collectedBy: workerId,
            });
            return true;
        } catch (error) {
            console.error('Error collecting bag:', error);
            return false;
        }
    },

    // Process bag and award coins, XP, and stats to student
    async processBag(
        bagId: string,
        ownerId: string,
        weight: number,
        materials: MaterialType[],
        workerId: string
    ): Promise<{ success: boolean; coinsAwarded: number; xpAwarded: number }> {
        try {
            // Calculate coins based on material type (market-based pricing)
            const { coins } = calculateBagCoins(weight, materials);
            const xpAwarded = Math.round(weight * 25); // 25 XP per kg recycled

            // Update the bag
            const bagRef = doc(db, 'smartBags', bagId);
            await updateDoc(bagRef, {
                status: 'processed',
                processedAt: serverTimestamp(),
                processedBy: workerId,
                actualWeight: weight,
                materials: materials,
                coinsAwarded: coins,
                xpAwarded: xpAwarded,
            });

            // Award coins, XP, and stats to student
            const userRef = doc(db, 'users', ownerId);
            const userSnap = await getDoc(userRef);

            if (userSnap.exists()) {
                const userData = userSnap.data();
                const currentCoins = userData.coins || 0;
                const currentXp = userData.xp || 0;
                const currentCo2 = userData.co2Saved || 0;
                const currentItems = userData.itemsTraded || 0;
                const currentLevel = userData.level || 1;
                const bagsRecycled = userData.bagsRecycled || 0;

                const newXp = currentXp + xpAwarded;

                // Calculate new level (100 XP per level, simple formula)
                const newLevel = Math.floor(newXp / 100) + 1;
                const leveledUp = newLevel > currentLevel;

                await updateDoc(userRef, {
                    coins: currentCoins + coins,
                    xp: newXp,
                    level: newLevel,
                    co2Saved: currentCo2 + (weight * 2.5), // ~2.5kg CO2 per kg recycled
                    itemsTraded: currentItems + 1,
                    bagsRecycled: bagsRecycled + 1,
                });

                // Create notification for student
                const notificationTitle = leveledUp
                    ? `Level Up! 🎉 Now Level ${newLevel}`
                    : `${coins} Coins Earned! 🪙`;
                const notificationMessage = leveledUp
                    ? `You earned ${coins} coins and ${xpAwarded} XP! Congratulations on reaching Level ${newLevel}!`
                    : `Your recycling bag (${weight}kg) has been processed. +${xpAwarded} XP`;

                await addDoc(collection(db, 'notifications'), {
                    userId: ownerId,
                    type: leveledUp ? 'level_up' : 'coin',
                    title: notificationTitle,
                    message: notificationMessage,
                    data: { bagId, coins, weight, xpAwarded, newLevel: leveledUp ? newLevel : null },
                    read: false,
                    createdAt: serverTimestamp(),
                });
            }

            return { success: true, coinsAwarded: coins, xpAwarded };
        } catch (error) {
            console.error('Error processing bag:', error);
            return { success: false, coinsAwarded: 0, xpAwarded: 0 };
        }
    },

    // Get user info by ID (for display)
    async getUserInfo(userId: string): Promise<{ name: string; avatar: string; coins?: number } | null> {
        try {
            const userRef = doc(db, 'users', userId);
            const userSnap = await getDoc(userRef);

            if (!userSnap.exists()) return null;

            const data = userSnap.data();
            return {
                name: data.name || 'Unknown',
                avatar: data.avatar || '',
                coins: data.coins || 0,
            };
        } catch (error) {
            console.error('Error getting user info:', error);
            return null;
        }
    },

    // Process a trade pickup QR code - transfer coins from buyer to seller
    async processTradePickup(
        tradeId: string,
        listingId: string,
        buyerId: string,
        sellerId: string,
        amount: number,
        workerId: string
    ): Promise<{ success: boolean; error?: string; buyerName?: string; sellerName?: string }> {
        console.log('🔄 processTradePickup called with:', { tradeId, listingId, buyerId, sellerId, amount, workerId });

        try {
            // 0. CHECK FOR DUPLICATE SCAN - Prevent same QR from being used twice
            console.log('🔍 Checking if trade already processed:', tradeId);
            const existingTradeQuery = query(
                collection(db, 'transactions'),
                where('tradeId', '==', tradeId)
            );
            const existingTrades = await getDocs(existingTradeQuery);

            if (!existingTrades.empty) {
                console.log('⚠️ Trade already processed:', tradeId);
                return { success: false, error: 'This QR has already been scanned. Trade was already completed.' };
            }

            // 1. Verify buyer has enough coins
            console.log('📍 Looking up buyer:', buyerId);
            const buyerRef = doc(db, 'users', buyerId);
            const buyerSnap = await getDoc(buyerRef);

            if (!buyerSnap.exists()) {
                console.error('❌ Buyer not found:', buyerId);
                return { success: false, error: `Buyer not found (ID: ${buyerId.substring(0, 8)}...)` };
            }

            const buyerData = buyerSnap.data();
            const buyerCoins = buyerData.coins || 0;
            console.log('✅ Buyer found:', buyerData.name, 'coins:', buyerCoins);

            if (buyerCoins < amount) {
                return { success: false, error: `Buyer has only ${buyerCoins} coins, needs ${amount}` };
            }

            // 2. Get seller data
            console.log('📍 Looking up seller:', sellerId);
            const sellerRef = doc(db, 'users', sellerId);
            const sellerSnap = await getDoc(sellerRef);

            if (!sellerSnap.exists()) {
                console.error('❌ Seller not found:', sellerId);
                return { success: false, error: `Seller not found (ID: ${sellerId.substring(0, 8)}...)` };
            }

            const sellerData = sellerSnap.data();
            const sellerCoins = sellerData.coins || 0;
            console.log('✅ Seller found:', sellerData.name, 'coins:', sellerCoins);

            // 3. Transfer coins: deduct from buyer, add to seller
            console.log('💰 Transferring', amount, 'coins...');
            await updateDoc(buyerRef, {
                coins: buyerCoins - amount,
            });

            await updateDoc(sellerRef, {
                coins: sellerCoins + amount,
            });
            console.log('✅ Coins transferred');

            // 4. Mark listing as SOLD (removes from marketplace)
            try {
                console.log('📍 Marking listing as sold:', listingId);
                const listingRef = doc(db, 'listings', listingId);
                await updateDoc(listingRef, {
                    status: 'sold',
                    soldAt: serverTimestamp(),
                    soldTo: buyerId,
                    completedAt: serverTimestamp(),
                });
                console.log('✅ Listing marked as sold');
            } catch (listingError) {
                console.warn('⚠️ Could not update listing (may not exist):', listingError);
            }

            // 5. Find the conversation and send pickup confirmation message
            try {
                console.log('💬 Finding conversation to send pickup confirmation...');
                const convsRef = collection(db, 'conversations');
                const q = query(convsRef, where('listingId', '==', listingId));
                const convSnap = await getDocs(q);

                if (!convSnap.empty) {
                    const convDoc = convSnap.docs[0];
                    const convId = convDoc.id;
                    const pickupTime = new Date().toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        dateStyle: 'medium',
                        timeStyle: 'short'
                    });

                    // Add pickup confirmation message to chat
                    await addDoc(collection(db, 'conversations', convId, 'messages'), {
                        senderId: 'system',
                        type: 'system',
                        text: `📦 Item picked up at ${pickupTime}! ${amount} coins transferred from buyer to seller. Trade complete! 🎉`,
                        timestamp: serverTimestamp(),
                        read: false,
                    });

                    // Update conversation status
                    await updateDoc(doc(db, 'conversations', convId), {
                        dealStatus: 'completed',
                        lastMessage: '📦 Item picked up! Trade complete.',
                        lastMessageAt: serverTimestamp(),
                    });
                    console.log('✅ Chat confirmation sent');
                }
            } catch (chatError) {
                console.warn('⚠️ Could not send chat confirmation:', chatError);
            }

            // 5. Log the transaction
            console.log('📝 Logging transaction...');
            await addDoc(collection(db, 'transactions'), {
                type: 'trade',
                tradeId,
                listingId,
                buyerId,
                sellerId,
                amount,
                processedBy: workerId,
                processedAt: serverTimestamp(),
            });

            // 6. Create notifications for both parties
            console.log('🔔 Creating notifications...');
            await addDoc(collection(db, 'notifications'), {
                userId: buyerId,
                type: 'trade_complete',
                title: '✅ Trade Complete!',
                message: `You picked up your item! ${amount} coins transferred.`,
                read: false,
                createdAt: serverTimestamp(),
            });

            await addDoc(collection(db, 'notifications'), {
                userId: sellerId,
                type: 'coin',
                title: `💰 ${amount} Coins Received!`,
                message: 'Your buyer picked up the item. Coins have been transferred to your wallet.',
                read: false,
                createdAt: serverTimestamp(),
            });

            console.log('✅ Trade complete!');
            return {
                success: true,
                buyerName: buyerData.name || 'Buyer',
                sellerName: sellerData.name || 'Seller',
            };
        } catch (error: any) {
            console.error('❌ Error processing trade pickup:', error);
            return { success: false, error: error.message || 'Failed to process trade' };
        }
    },

    // Check if a trade QR is valid and get details
    async getTradeDetails(tradeId: string, listingId: string): Promise<{
        valid: boolean;
        error?: string;
        listing?: { title: string; image?: string };
        buyer?: { name: string; avatar: string };
        seller?: { name: string; avatar: string };
        amount?: number;
    }> {
        try {
            // Get listing
            const listingRef = doc(db, 'listings', listingId);
            const listingSnap = await getDoc(listingRef);

            if (!listingSnap.exists()) {
                return { valid: false, error: 'Listing not found' };
            }

            const listingData = listingSnap.data();

            if (listingData.status === 'completed') {
                return { valid: false, error: 'This trade has already been completed' };
            }

            return {
                valid: true,
                listing: {
                    title: listingData.title,
                    image: listingData.images?.[0],
                },
                amount: listingData.price,
            };
        } catch (error) {
            console.error('Error getting trade details:', error);
            return { valid: false, error: 'Failed to verify trade' };
        }
    }
};
