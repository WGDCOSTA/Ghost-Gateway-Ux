# GhostNet UX Gateway

Production-grade frontend interface for the GhostNode Pro ecosystem. This gateway consumes the public HTTP + WebSocket APIs of Primary (`api.efps.live`) and Fallback (`node2.efps.live`) nodes, providing a secure, zero-trust user experience for distributed storage and communication.

## Features

- **Automatic Failover**: `NodeSelector` service monitors primary node health and switches to fallback automatically on failure (timeout, 5xx, network error).
- **Secure Authentication**: Integration with **Phantom Wallet** (Solana) and **GhostID** (Challenge-Response JWT) for protected operations.
- **GhostDrive UI**: Interface for uploading, checking status (owner-only), and downloading files from the distributed storage network.
- **GhostChat UI**: Real-time encrypted chat via WebSocket with automatic reconnection and node failover.
- **Observability**: Dashboard showing real-time connectivity status and node health.

## Tech Stack

- **Framework**: React 19 (via Vite 6)
- **Language**: TypeScript (Strict)
- **Styling**: Tailwind CSS v3
- **Crypto**: `bs58` (Solana encoding), `vite-plugin-node-polyfills` (Buffer support)
- **Icons**: `lucide-react`

## Getting Started

### Prerequisites

- Node.js v20+
- `npm`

### Installation

1. Clone the repository (or navigate to directory).
2. Install dependencies:
   ```bash
   npm install
   ```

### Configuration

Create a `.env` file (or use default):

```env
VITE_PRIMARY_BASE_URL=https://api.efps.live
VITE_FALLBACK_BASE_URL=https://node2.efps.live
VITE_PRIMARY_WS_URL=wss://api.efps.live/ghostchat
VITE_FALLBACK_WS_URL=wss://node2.efps.live/ghostchat
```

### Running Locally

```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

## Architecture

See [docs/architecture.md](docs/architecture.md) for detailed design.

## Failover Logic

The `NodeSelector` service wraps all API calls. 
- GET /status serves as the health check.
- Stickiness: Starts on Primary. If Primary fails 3 consecutive requests or timed out, switches to Fallback.
- Recovery: Dashboard allows "Force Recheck Primary" to attempt restoration.

## Security

- **Zero-Trust**: The UX never handles plaintext private keys. All signing happens in the user's wallet (Phantom).
- **HTTPS Only**: WSS is enforced to prevent Mixed Content errors.
