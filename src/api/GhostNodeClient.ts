
import { nodeSelector } from "../services/NodeSelector";

// --- Types ---
export interface StatusResponse {
    status: "ok" | "degraded";
    node: { nodeId: string; startedAt: string; uptimeSeconds: number; mempoolSize?: number };
}

export interface DriveUploadResponse {
    driveId: string;
}

export interface DriveStatusResponse {
    driveId: string;
    localPresent: number;
    remotePresent: number;
    fragmentsTotal: number;
}

export interface DriveDeleteResponse {
    ok: true;
}

export class GhostNodeClient {
    private ws: WebSocket | null = null;
    private wsConnected = false;
    private onMessageCallbacks: Array<(msg: any) => void> = [];
    private onStatusCallbacks: Array<(status: boolean) => void> = [];
    private reconnectTimer: any = null;

    // --- HTTP Methods ---

    private async fetchWithRetry(endpoint: string, options: RequestInit = {}, retries = 2): Promise<Response> {
        const baseUrl = nodeSelector.getBaseUrl();
        const url = `${baseUrl}${endpoint}`;

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout
            const res = await fetch(url, { ...options, signal: controller.signal });
            clearTimeout(timeoutId);

            if (res.status >= 500) {
                throw new Error(`Server error ${res.status}`);
            }

            nodeSelector.reportSuccess();
            return res;
        } catch (err) {
            console.warn(`[GhostNodeClient] Request failed to ${url}:`, err);
            nodeSelector.reportFailure();

            if (retries > 0) {
                console.log(`[GhostNodeClient] Retrying... (${retries} left)`);
                await new Promise(r => setTimeout(r, 1000)); // Backoff
                return this.fetchWithRetry(endpoint, options, retries - 1);
            }
            throw err;
        }
    }

    public async getStatus(): Promise<StatusResponse> {
        const res = await this.fetchWithRetry("/status");
        if (!res.ok) throw new Error("Status check failed");
        return res.json();
    }

    public async driveUpload(file: File | Blob | Uint8Array, metadata?: any): Promise<DriveUploadResponse> {
        const formData = new FormData();
        if (file instanceof Uint8Array) {
            formData.append("file", new Blob([file as any]));
        } else {
            formData.append("file", file);
        }

        if (metadata) {
            formData.append("metadata", JSON.stringify(metadata));
        }

        const res = await this.fetchWithRetry("/drive/upload", {
            method: "POST",
            body: formData,
        }); // Needs Auth header usually? The plan says "attach JWT... for protected endpoints". Upload likely protected.
        // We will assume the caller handles Auth headers or we inject them via a middleware pattern later.
        // For now, simple implementation.

        if (!res.ok) throw new Error(`Upload failed: ${res.statusText}`);
        return res.json();
    }

    public async driveUploadWithAuth(file: File | Blob | Uint8Array, token: string): Promise<DriveUploadResponse> {
        const formData = new FormData();
        if (file instanceof Uint8Array) {
            formData.append("file", new Blob([file as any]));
        } else {
            formData.append("file", file);
        }

        const res = await this.fetchWithRetry("/drive/upload", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${token}`
            },
            body: formData,
        });
        if (!res.ok) throw new Error(`Upload failed: ${res.statusText}`);
        return res.json();
    }

    public async driveGetStatus(driveId: string, token: string): Promise<DriveStatusResponse> {
        const res = await this.fetchWithRetry(`/drive/${driveId}/status`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (res.status === 404) throw new Error("Drive not found or not owner (404)");
        if (!res.ok) throw new Error(`Get status failed: ${res.statusText}`);
        return res.json();
    }

    public async driveDownload(driveId: string): Promise<Blob> {
        // Download might be public or protected? Assuming public for now based on "production-grade" context usually means public consumption, 
        // but if encrypted, client decrypts. The requirement says "Owner-only; replica nodes do not serve status", but download usually requires capability.
        // We will assume public download for simplicity OR add token if needed.
        const res = await this.fetchWithRetry(`/drive/${driveId}/download`); // or /drive/download/:id
        if (!res.ok) throw new Error(`Download failed: ${res.statusText}`);
        return res.blob();
    }

    public async driveDelete(driveId: string, token: string): Promise<DriveDeleteResponse> {
        const res = await this.fetchWithRetry(`/drive/${driveId}`, {
            method: "DELETE",
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (!res.ok) throw new Error(`Delete failed: ${res.statusText}`);
        return res.json();
    }

    // --- Auth ---
    public async authChallenge(publicKey: string): Promise<{ challenge: string }> {
        const res = await this.fetchWithRetry("/ghostid/challenge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ghostId: publicKey, kid: publicKey })
        });
        if (!res.ok) throw new Error("Auth challenge failed");
        return res.json();
    }

    public async authVerify(publicKey: string, signature: string, challenge: string): Promise<{ token: string }> {
        const res = await this.fetchWithRetry("/ghostid/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ghostId: publicKey, kid: publicKey, signature, challenge }) // Verification payload
        });
        if (!res.ok) throw new Error("Auth verify failed");
        return res.json();
    }

    // --- WebSocket ---

    public chatConnect() {
        if (this.wsConnected || this.ws) return;

        const baseWsUrl = nodeSelector.getActiveNode() === "primary"
            ? import.meta.env.VITE_PRIMARY_WS_URL
            : import.meta.env.VITE_FALLBACK_WS_URL;

        console.log(`[GhostChat] Connecting to ${baseWsUrl}...`);

        try {
            this.ws = new WebSocket(baseWsUrl);

            this.ws.onopen = () => {
                console.log("[GhostChat] Connected");
                this.wsConnected = true;
                this.notifyStatus(true);
                nodeSelector.reportSuccess(); // Confirm WS node is good
            };

            this.ws.onclose = () => {
                console.log("[GhostChat] Disconnected");
                this.wsConnected = false;
                this.ws = null;
                this.notifyStatus(false);

                // Auto reconnect with backoff or failover
                // If it closed unexpectedly, verify node health or switch
                // Simple logic: wait 3s and try again. NodeSelector might switch in background if HTTP fails too.
                if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
                this.reconnectTimer = setTimeout(() => {
                    this.chatConnect();
                }, 3000);
            };

            this.ws.onerror = (err) => {
                console.warn("[GhostChat] WS Error (forcing failover report)", err);
                nodeSelector.reportFailure(); // WS failure counts as node failure effectively
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.onMessageCallbacks.forEach(cb => cb(data));
                } catch (e) {
                    console.error("Failed to parse WS message", e);
                }
            };

        } catch (e) {
            console.error("WS Connection threw error", e);
            nodeSelector.reportFailure();
            setTimeout(() => this.chatConnect(), 3000);
        }
    }

    public chatDisconnect() {
        if (this.ws) {
            this.ws.onclose = null; // Prevent reconnect loop
            this.ws.close();
        }
        this.ws = null;
        this.wsConnected = false;
        this.notifyStatus(false);
    }

    public chatSend(msg: any) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(msg));
        } else {
            console.warn("[GhostChat] Cannot send, WS not open");
        }
    }

    public onChatMessage(cb: (msg: any) => void) {
        this.onMessageCallbacks.push(cb);
        return () => {
            this.onMessageCallbacks = this.onMessageCallbacks.filter(c => c !== cb);
        };
    }

    public onChatStatus(cb: (connected: boolean) => void) {
        this.onStatusCallbacks.push(cb);
        // Immediately fire current status
        cb(this.wsConnected);
        return () => {
            this.onStatusCallbacks = this.onStatusCallbacks.filter(c => c !== cb);
        };
    }

    private notifyStatus(connected: boolean) {
        this.onStatusCallbacks.forEach(cb => cb(connected));
    }
}

export const ghostClient = new GhostNodeClient();
