
import React, { useEffect, useState } from "react";
import { ghostClient } from "../api/GhostNodeClient";
import { nodeSelector } from "../services/NodeSelector";
import { Shield, AlertTriangle, RefreshCw, Server, Wifi } from "lucide-react";

export const Dashboard: React.FC = () => {
    const [status, setStatus] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [connectedUrl, setConnectedUrl] = useState(nodeSelector.getBaseUrl());
    const [wsConnected, setWsConnected] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const checkStatus = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await ghostClient.getStatus();
            setStatus(data);
            setConnectedUrl(nodeSelector.getBaseUrl());
        } catch (err) {
            setError("Failed to fetch node status");
            setConnectedUrl(nodeSelector.getBaseUrl());
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        checkStatus();
        const interval = setInterval(checkStatus, 10000); // Poll status every 10s

        const removeWsListener = ghostClient.onChatStatus((connected) => {
            setWsConnected(connected);
        });

        // Ensure WS is connected
        ghostClient.chatConnect();

        return () => {
            clearInterval(interval);
            removeWsListener();
            ghostClient.chatDisconnect();
        };
    }, []);

    const handleForcePrimary = async () => {
        const success = await nodeSelector.forceRecheckPrimary();
        if (success) {
            checkStatus();
        } else {
            alert("Primary node is still unreachable.");
        }
    };

    const isPrimary = connectedUrl.includes("api.efps.live");

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-6 animate-fade-in text-white">
            <h1 className="text-3xl font-bold flex items-center gap-3">
                <Shield className="w-10 h-10 text-cyan-400" />
                GhostNet UX Gateway
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Connection Card */}
                <div className={`p-6 rounded-xl border ${error ? "border-red-500/50 bg-red-900/10" : "border-gray-700 bg-gray-800/50"} backdrop-blur-sm`}>
                    <div className="flex justify-between items-start mb-4">
                        <h2 className="text-xl font-semibold flex items-center gap-2">
                            <Server className="w-5 h-5" /> Node Connection
                        </h2>
                        {isPrimary ? (
                            <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-mono border border-green-500/30">
                                PRIMARY
                            </span>
                        ) : (
                            <span className="px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400 text-xs font-mono border border-yellow-500/30">
                                FALLBACK
                            </span>
                        )}
                    </div>

                    <div className="space-y-2 font-mono text-sm opacity-80">
                        <div className="flex justify-between">
                            <span>Base URL:</span>
                            <span className="text-cyan-300">{connectedUrl}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>WS Status:</span>
                            <span className={wsConnected ? "text-green-400" : "text-red-400"}>
                                {wsConnected ? "CONNECTED" : "DISCONNECTED"}
                            </span>
                        </div>
                    </div>

                    {!isPrimary && (
                        <button
                            onClick={handleForcePrimary}
                            className="mt-4 w-full py-2 bg-blue-600 hover:bg-blue-500 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2"
                        >
                            <RefreshCw className="w-4 h-4" /> Force Recheck Primary
                        </button>
                    )}
                </div>

                {/* Status Card */}
                <div className="p-6 rounded-xl border border-gray-700 bg-gray-800/50 backdrop-blur-sm">
                    <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                        <Wifi className="w-5 h-5" /> Network Health
                    </h2>

                    {loading && !status ? (
                        <div className="flex items-center justify-center h-24">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400"></div>
                        </div>
                    ) : status ? (
                        <div className="space-y-3">
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-400">Node ID</span>
                                <span className="font-mono text-xs text-white">{status.node.nodeId.substring(0, 12)}...</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-400">Uptime</span>
                                <span className="font-mono">{Math.floor(status.node.uptimeSeconds / 60)}m</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-gray-400">Status</span>
                                <span className="text-green-400 uppercase font-bold text-xs tracking-wider">{status.status}</span>
                            </div>
                        </div>
                    ) : (
                        <div className="text-red-400 flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5" />
                            {error || "Unknown status"}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
