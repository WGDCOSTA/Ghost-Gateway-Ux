
import React, { useEffect, useState, useRef } from 'react';
import { ghostClient } from '../api/GhostNodeClient';
import { nodeSelector } from '../services/NodeSelector';
import { MessageSquare, Send, RotateCw, User, Zap } from 'lucide-react';

interface ChatMessage {
    id: string;
    sender: string;
    content: string;
    timestamp: number;
    isSelf?: boolean;
}

export const GhostChat: React.FC = () => {
    const [connected, setConnected] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [nodeUrl, setNodeUrl] = useState(nodeSelector.getActiveNode());

    useEffect(() => {
        // Connect on mount
        ghostClient.chatConnect(); // Ensure connection

        const removeStatusListener = ghostClient.onChatStatus((status) => {
            setConnected(status);
            setNodeUrl(nodeSelector.getActiveNode());
        });

        const removeMsgListener = ghostClient.onChatMessage((data) => {
            // Validate message shape or adapt
            // Assuming data is { sender: string, content: string, timestamp: number, ... }
            // If it's just raw JSON, we wrap it.
            const msg: ChatMessage = {
                id: data.id || Math.random().toString(36).substring(7),
                sender: data.sender || "Anonymous",
                content: data.content || JSON.stringify(data),
                timestamp: data.timestamp || Date.now(),
                isSelf: false // We can't easily know self unless we send an ID, but for now assume incoming is others
            };
            setMessages(prev => [...prev.slice(-49), msg]); // Keep last 50
        });

        return () => {
            removeStatusListener();
            removeMsgListener();
            ghostClient.chatDisconnect();
        };
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const handleSend = () => {
        if (!input.trim() || !connected) return;

        const msg = {
            type: "message",
            content: input,
            sender: "Me", // Server might overwrite this based on Auth? 
            timestamp: Date.now()
        };

        ghostClient.chatSend(msg);

        // Optimistic update
        setMessages(prev => [...prev.slice(-49), { ...msg, id: Math.random().toString(), isSelf: true } as ChatMessage]);
        setInput("");
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="p-4 max-w-4xl mx-auto h-[calc(100vh-100px)] flex flex-col gap-4 animate-fade-in text-white">
            {/* Header */}
            <div className="flex justify-between items-center bg-gray-800/80 backdrop-blur p-4 rounded-xl border border-gray-700">
                <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${connected ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-500"}`}>
                        <MessageSquare className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold">GhostChat</h1>
                        <div className="flex items-center gap-2 text-xs font-mono">
                            <Zap className={`w-3 h-3 ${connected ? "text-yellow-400" : "text-gray-600"}`} />
                            <span className={connected ? "text-green-400" : "text-red-400"}>
                                {connected ? "Live" : "Disconnected"}
                            </span>
                            <span className="text-gray-500">•</span>
                            <span className="text-gray-400 uppercase">{nodeUrl}</span>
                        </div>
                    </div>
                </div>

                {!connected && (
                    <button
                        onClick={() => ghostClient.chatConnect()}
                        className="p-2 bg-gray-700 hover:bg-gray-600 rounded-full transition-colors"
                        title="Reconnect"
                    >
                        <RotateCw className="w-5 h-5" />
                    </button>
                )}
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto bg-gray-900/50 rounded-xl border border-gray-800 p-4 space-y-4 shadow-inner custom-scrollbar">
                {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-gray-600 space-y-2 opacity-50">
                        <MessageSquare className="w-12 h-12" />
                        <p>No messages yet. Start the conversation.</p>
                    </div>
                ) : (
                    messages.map((msg) => (
                        <div key={msg.id} className={`flex ${msg.isSelf ? "justify-end" : "justify-start"}`}>
                            <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${msg.isSelf
                                ? "bg-blue-600 text-white rounded-br-none"
                                : "bg-gray-800 text-gray-200 rounded-bl-none border border-gray-700"
                                }`}>
                                {!msg.isSelf && (
                                    <div className="flex items-center gap-2 mb-1 text-xs text-cyan-400 font-bold opacity-80">
                                        <User className="w-3 h-3" />
                                        {msg.sender}
                                    </div>
                                )}
                                <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                                <div className={`text-[10px] mt-1 text-right opacity-50 ${msg.isSelf ? "text-blue-200" : "text-gray-500"}`}>
                                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            </div>
                        </div>
                    ))
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="bg-gray-800/80 backdrop-blur p-4 rounded-xl border border-gray-700 flex gap-4">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message..."
                    disabled={!connected}
                    className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <button
                    onClick={handleSend}
                    disabled={!connected || !input.trim()}
                    className="bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white p-3 rounded-lg transition-colors flex items-center justify-center"
                >
                    <Send className="w-5 h-5" />
                </button>
            </div>
        </div>
    );
};
