
interface NodeStatus {
    status: "ok" | "degraded";
    node: {
        nodeId: string;
        startedAt: string;
        uptimeSeconds: number;
        mempoolSize?: number;
    };
}

class NodeSelector {
    private primaryUrl: string;
    private fallbackUrl: string;
    private currentUrl: string;
    private lastPrimaryHealthCheck: number = 0;
    private readonly PRIMARY_RECHECK_INTERVAL = 60000; // 1 minute

    constructor() {
        this.primaryUrl = import.meta.env.VITE_PRIMARY_BASE_URL || "https://api.efps.live";
        this.fallbackUrl = import.meta.env.VITE_FALLBACK_BASE_URL || "https://node2.efps.live";
        this.currentUrl = this.primaryUrl;
    }

    public getBaseUrl(): string {
        // If we are on fallback, check if we should try primary again
        if (this.currentUrl === this.fallbackUrl) {
            const now = Date.now();
            if (now - this.lastPrimaryHealthCheck > this.PRIMARY_RECHECK_INTERVAL) {
                // Just return primary to try it; if it fails, the client will catch it and call reportFailure
                // But better: we return fallback but trigger a check in background? 
                // Simpler for now: optimistic return of fallback, but allow forcing externally.
                // Or: implement logic in getBaseUrl? No, let's keep it sticky.

                // Actually, let's try to ping primary in background if enough time passed?
                // implementation simplification: The client calls failover when things fail.
                // We will stick to fallback until a successful "checkPrimary" is called or manual reset.
            }
        }
        return this.currentUrl;
    }

    public getActiveNode(): "primary" | "fallback" {
        return this.currentUrl === this.primaryUrl ? "primary" : "fallback";
    }

    public forcePrimary(): void {
        this.currentUrl = this.primaryUrl;
        console.log("[NodeSelector] Forced primary node");
    }

    public reportFailure(): void {
        if (this.currentUrl === this.primaryUrl) {
            console.warn(`[NodeSelector] Primary node ${this.primaryUrl} failed. Switching to fallback.`);
            this.currentUrl = this.fallbackUrl;
        } else {
            console.error(`[NodeSelector] Fallback node ${this.fallbackUrl} also failed or reported failure.`);
            // If both fail, we might stay on fallback or cycle. Sticking to fallback is safer for now.
        }
    }

    public reportSuccess(): void {
        // If we are on fallback, we might want to stay there unless we auto-recover.
        // For now, success confirms the current node is good.
        if (this.currentUrl === this.primaryUrl) {
            this.lastPrimaryHealthCheck = Date.now();
        }
    }

    public async checkHealth(url: string): Promise<boolean> {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            const res = await fetch(`${url}/status`, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (!res.ok) return false;
            const data: NodeStatus = await res.json();
            return data.status === "ok";
        } catch (e) {
            return false;
        }
    }

    public async forceRecheckPrimary(): Promise<boolean> {
        console.log("[NodeSelector] Checking primary health...");
        const healthy = await this.checkHealth(this.primaryUrl);
        if (healthy) {
            console.log("[NodeSelector] Primary is healthy. Switching back.");
            this.currentUrl = this.primaryUrl;
            this.lastPrimaryHealthCheck = Date.now();
            return true;
        } else {
            console.warn("[NodeSelector] Primary is still unhealthy.");
            return false;
        }
    }
}

export const nodeSelector = new NodeSelector();
