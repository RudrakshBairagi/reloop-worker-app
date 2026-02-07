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
    async getUserInfo(userId: string): Promise<{ name: string; avatar: string } | null> {
        try {
            const userRef = doc(db, 'users', userId);
            const userSnap = await getDoc(userRef);

            if (!userSnap.exists()) return null;

            const data = userSnap.data();
            return {
                name: data.name || 'Unknown',
                avatar: data.avatar || '',
            };
        } catch (error) {
            console.error('Error getting user info:', error);
            return null;
        }
    }
};
