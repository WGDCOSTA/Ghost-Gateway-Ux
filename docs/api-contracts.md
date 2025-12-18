# API Contracts

The following TypeScript interfaces define the contract between the UX Gateway and GhostNode Pro instances.

## Status Check
**GET /status**

```typescript
export interface StatusResponse {
  status: "ok" | "degraded";
  node: { 
    nodeId: string; 
    startedAt: string; 
    uptimeSeconds: number; 
    mempoolSize?: number;
  };
}
```

## GhostDrive

### Upload
**POST /drive/upload**
- **Auth**: Protected (Bear Token)
- **Body**: Multipart/Form-Data (`file`, optional `metadata` JSON)

```typescript
export interface DriveUploadResponse { 
  driveId: string; 
}
```

### Get Status (Owner Only)
**GET /drive/:driveId/status**
- **Auth**: Protected (Bear Token)
- **Note**: Only the owner node returns 200. Replicas return 404 for this specific endpoint to protect metadata.

```typescript
export interface DriveStatusResponse {
  driveId: string;
  localPresent: number;  // 1 if local node has it
  remotePresent: number; // Count of peers with fragments
  fragmentsTotal: number;
}
```

### Delete
**DELETE /drive/:driveId**
- **Auth**: Protected (Bear Token)

```typescript
export interface DriveDeleteResponse { 
  ok: true; 
}
```

## GhostChat (WebSocket)
**WSS /ghostchat**

- **Messages**: JSON objects
- **Behavior**: Broadcasts received message to all connected clients.

## Authentication
**POST /auth/challenge**
Request: `{ publicKey: string }`
Response: `{ challenge: string }`

**POST /auth/verify**
Request: `{ publicKey: string, signature: string (base58), challenge: string }`
Response: `{ token: string }`
