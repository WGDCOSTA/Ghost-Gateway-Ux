# GhostNet UX Gateway Architecture

## Overview
This project is a React-based Single Page Application (SPA) designed to interface with the GhostNode Pro distributed network. It acts as a robust client for interacting with storage nodes (GhostDrive), secure chat (GhostChat), and authentication services (GhostID).

## Component Diagram

```mermaid
graph TD
    Client[Browser Client]
    
    subgraph "Core Services"
        NS[NodeSelector Service]
        Auth[AuthContext]
        API[GhostNodeClient]
    end
    
    subgraph "External Nodes"
        Primary[Primary Node (HTTP/WSS)]
        Fallback[Fallback Node (HTTP/WSS)]
    end
    
    Client --> Auth
    Auth --> Phantom[Phantom Wallet]
    
    Client --> API
    API --> NS
    
    NS -- Health Check --> Primary
    NS -- Health Check --> Fallback
    
    API -- Request --> Primary
    API -- Retry/Failover --> Fallback
```

## Key Modules

### 1. NodeSelector
- **Responsibility**: Maintains the "Active Node" URL.
- **Logic**: 
    - Defaults to Primary.
    - If a request fails with network error or 5xx, marks Primary as degraded and switches to Fallback.
    - Provides specific methods to `forceRecheckPrimary()` manually via Dashboard.
    - Stickiness: Once switched, it stays on Fallback until manual intervention or background health check passes (periodically).

### 2. GhostNodeClient
- **Responsibility**: Unified typed interface for all network calls.
- **Features**:
    - **Retries**: Automatically retries failed idempotent requests (GET status) with exponential backoff logic (simplified to linear in v0.1).
    - **Auth Injection**: Accepts JWT tokens for secure routes (`/drive/upload`, `/drive/:id/status`).
    - **WebSocket**: Manages the `GhostChat` connection, propagating events and handling unexpected closures.

### 3. Authentication
- **Flow**:
    1. User connects Phantom Wallet.
    2. User clicks "Sign to Login".
    3. Client requests Challenge from Node (`POST /auth/challenge`).
    4. Wallet signs challenge message.
    5. Client sends Signature to Node (`POST /auth/verify`).
    6. Node returns JWT.
    7. JWT is stored in session and memory.

## Directory Structure
```
src/
  api/          # GhostNodeClient, types
  context/      # AuthContext, Global state
  pages/        # Dashboard, Drive, Chat
  services/     # NodeSelector
  components/   # Reusable UI (Button, Card, etc. - currently inline for speed)
```
