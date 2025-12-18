
import React, { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { ghostClient } from "../api/GhostNodeClient";
import bs58 from "bs58";

// Minimal Phantom type definition
interface PhantomProvider {
    isPhantom: boolean;
    connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString: () => string } }>;
    disconnect: () => Promise<void>;
    signMessage: (message: Uint8Array, encoding: string) => Promise<{ signature: Uint8Array }>;
    on: (event: string, callback: (args: any) => void) => void;
    publicKey: { toString: () => string } | null;
}

interface AuthContextType {
    isConnected: boolean;
    walletAddress: string | null;
    authToken: string | null;
    isAuthenticating: boolean;
    connectWallet: () => Promise<void>;
    disconnectWallet: () => Promise<void>;
    authenticate: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [walletAddress, setWalletAddress] = useState<string | null>(null);
    const [authToken, setAuthToken] = useState<string | null>(null);
    const [isAuthenticating, setIsAuthenticating] = useState(false);
    const [provider, setProvider] = useState<PhantomProvider | null>(null);

    useEffect(() => {
        // Detect Phantom
        const getProvider = () => {
            if ("solana" in window) {
                const anyWindow = window as any;
                const provider = anyWindow.solana;
                if (provider?.isPhantom) {
                    return provider as PhantomProvider;
                }
            }
            return null;
        };

        const p = getProvider();
        setProvider(p);

        if (p) {
            // Eager connect if trusted
            p.connect({ onlyIfTrusted: true })
                .then(({ publicKey }) => {
                    setWalletAddress(publicKey.toString());
                    console.log("[Auth] Eagerly connected to", publicKey.toString());
                })
                .catch(() => {
                    // Not trusted/connected yet, ignore
                });
        }
    }, []);

    const connectWallet = async () => {
        if (!provider) {
            window.open("https://phantom.app/", "_blank");
            return;
        }
        try {
            const { publicKey } = await provider.connect();
            setWalletAddress(publicKey.toString());
        } catch (err) {
            console.error("[Auth] User rejected connection", err);
        }
    };

    const disconnectWallet = async () => {
        if (provider) {
            await provider.disconnect();
        }
        setWalletAddress(null);
        setAuthToken(null);
        sessionStorage.removeItem("ghost_jwt");
    };

    const authenticate = async () => {
        if (!walletAddress || !provider) return;
        setIsAuthenticating(true);

        // Mock Mode for testing when backend is not ready
        if (import.meta.env.VITE_MOCK_AUTH === 'true') {
            console.warn("[Auth] Using MOCK Authentication");
            setTimeout(() => {
                const mockToken = "mock_jwt_token_" + Math.random().toString(36).substring(7);
                setAuthToken(mockToken);
                sessionStorage.setItem("ghost_jwt", mockToken);
                console.log("[Auth] Authenticated (MOCK)");
                setIsAuthenticating(false);
            }, 1000);
            return;
        }

        try {
            // 1. Get Challenge
            const { challenge } = await ghostClient.authChallenge(walletAddress);

            // 2. Sign Challenge
            const encodedMessage = new TextEncoder().encode(challenge);
            const { signature } = await provider.signMessage(encodedMessage, "utf8");

            // 3. Verify
            const signatureBase58 = bs58.encode(signature);
            const { token } = await ghostClient.authVerify(walletAddress, signatureBase58, challenge);

            setAuthToken(token);
            sessionStorage.setItem("ghost_jwt", token);
            console.log("[Auth] Authenticated successfully");
        } catch (err) {
            console.error("[Auth] Authentication failed", err);
            alert("Authentication failed. See console.");
        } finally {
            setIsAuthenticating(false);
        }
    };

    return (
        <AuthContext.Provider value={{
            isConnected: !!walletAddress,
            walletAddress,
            authToken,
            isAuthenticating,
            connectWallet,
            disconnectWallet,
            authenticate
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used within AuthProvider");
    return context;
};
