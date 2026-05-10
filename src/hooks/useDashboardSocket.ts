import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext'; // Adjusted import path to match project structure
import io, { Socket } from 'socket.io-client';
import { getBackendUrl, getBackendOrigin, getSocketUrl } from '@/lib/utils/backendUrl'

interface Achievement {
    id: string;
    title: string;
    description: string;
    icon: string;
    points: number;
    color: string;
    timestamp: string;
}

interface ProgressUpdate {
    weeklyProgress: number;
    averageScore: number;
    studyStreak: number;
    totalStudyTime: number;
    timestamp: string;
}

export const useDashboardSocket = () => {
    const { user } = useAuth();
    const [socket, setSocket] = useState<Socket | null>(null);
    const [lastAchievement, setLastAchievement] = useState<Achievement | null>(null);
    const [lastProgressUpdate, setLastProgressUpdate] = useState<ProgressUpdate | null>(null);

    useEffect(() => {
        if (!user) return;

        // Initialize socket connection
        // Ensure we use the correct URL from environment or default
        const socketUrl = process.env.NEXT_PUBLIC_API_URL || getSocketUrl();
        // Remove /api if it's part of the URL as socket.io usually connects to root
        const baseUrl = socketUrl.replace(/\/api$/, '');

        const newSocket = io(baseUrl, {
            path: '/socket.io',
            transports: ['websocket'],
            auth: {
                userId: user.id // Send userId for authentication/room joining
            }
        });

        newSocket.on('connect', () => {
            console.log('Dashboard socket connected');
        });

        newSocket.on('achievement:unlocked', (data: Achievement) => {
            console.log('Achievement unlocked:', data);
            setLastAchievement(data);
        });

        newSocket.on('progress:update', (data: ProgressUpdate) => {
            console.log('Progress updated:', data);
            setLastProgressUpdate(data);
        });

        setSocket(newSocket);

        // Cleanup on unmount
        return () => {
            newSocket.disconnect();
        };
    }, [user]);

    const clearAchievement = () => {
        setLastAchievement(null);
    };

    return {
        socket,
        lastAchievement,
        lastProgressUpdate,
        clearAchievement
    };
};
