
// WS check removed to avoid dependency issues
// Actually node 20 has fetch but not native WebSocket client (only in browser). 
// I'll use a simple http/https check and skip WS deep verify if 'ws' package is missing, 
// OR I can try to use 'ws' assuming it might be in node_modules if vite used it (unlikely dev dep).
// Wait, I can't easily install 'ws'.
// I will verify HTTP endpoints first. For WS, I'll relies on the handshake failure logic in client logs.
// Actually, I can use the 'ws' module since I saw 'vite' installed, it often depends on 'ws'. 
// Let's try to import 'ws'.

// Check Primary
const PRIMARY = "https://api.efps.live";
const FALLBACK = "https://node2.efps.live";

async function checkHttp(baseUrl, label) {
    console.log(`\n--- Checking ${label} (${baseUrl}) ---`);

    // 1. Status
    try {
        const res = await fetch(`${baseUrl}/status`);
        console.log(`GET /status: ${res.status} ${res.statusText}`);
        if (res.ok) console.log("  -> OK");
    } catch (e) {
        console.log(`GET /status: FAILED (${e.message})`);
    }

    // 2. Auth (GhostID)
    try {
        const res = await fetch(`${baseUrl}/ghostid/challenge`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ghostId: "diag-test", kid: "diag-test" })
        });
        console.log(`POST /ghostid/challenge: ${res.status} ${res.statusText}`);
        if (res.status === 502) console.log("  -> Service likely DOWN (Bad Gateway)");
    } catch (e) {
        console.log(`POST /ghostid/challenge: FAILED (${e.message})`);
    }
}

async function run() {
    await checkHttp(PRIMARY, "PRIMARY");
    await checkHttp(FALLBACK, "FALLBACK");
}

run();
