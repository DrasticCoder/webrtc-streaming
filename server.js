const express = require('express');
const WebSocket = require('ws');
const http = require('http');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 8080;

// Store active broadcasters and viewers
const broadcasters = new Map(); // broadcasterId -> WebSocket
const viewers = new Map(); // viewerId -> WebSocket
const broadcasterStreams = new Map(); // broadcasterId -> stream metadata

// Serve static files
app.use(express.static('public'));

// API endpoint to get active broadcasters
app.get('/broadcasters', (req, res) => {
  const activeBroadcasters = Array.from(broadcasters.keys()).map((id) => ({
    id,
    ...broadcasterStreams.get(id),
  }));
  res.json({ broadcasters: activeBroadcasters });
});

// WebSocket connection handling for WebRTC signaling
wss.on('connection', (ws, req) => {
  console.log('New WebSocket connection');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      switch (data.type) {
        case 'register-broadcaster':
          handleRegisterBroadcaster(ws, data);
          break;
        case 'register-viewer':
          handleRegisterViewer(ws, data);
          break;
        case 'webrtc-offer':
          handleWebRTCOffer(data);
          break;
        case 'webrtc-answer':
          handleWebRTCAnswer(data);
          break;
        case 'webrtc-ice-candidate':
          handleICECandidate(data);
          break;
        case 'request-stream':
          handleStreamRequest(data);
          break;
        case 'stop-broadcast':
          handleStopBroadcast(ws, data.broadcasterId);
          break;
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
    }
  });

  ws.on('close', () => {
    console.log('WebSocket connection closed');

    // Clean up broadcaster if this connection was a broadcaster
    for (const [broadcasterId, wsConnection] of broadcasters) {
      if (wsConnection === ws) {
        handleStopBroadcast(ws, broadcasterId);
        break;
      }
    }

    // Clean up viewer if this connection was a viewer
    for (const [viewerId, wsConnection] of viewers) {
      if (wsConnection === ws) {
        viewers.delete(viewerId);
        console.log(`Viewer ${viewerId} disconnected`);
        break;
      }
    }
  });
});

function handleRegisterBroadcaster(ws, data) {
  const { broadcasterId, metadata } = data;
  console.log(`Registering broadcaster: ${broadcasterId}`);

  broadcasters.set(broadcasterId, ws);
  broadcasterStreams.set(broadcasterId, {
    startTime: Date.now(),
    ...metadata,
  });

  // Notify all viewers about new broadcaster
  notifyViewersOfBroadcasterUpdate();

  ws.send(
    JSON.stringify({
      type: 'broadcaster-registered',
      broadcasterId,
    }),
  );
}

function handleRegisterViewer(ws, data) {
  const { viewerId } = data;
  console.log(`Registering viewer: ${viewerId}`);

  viewers.set(viewerId, ws);

  // Send current broadcasters list to new viewer
  const activeBroadcasters = Array.from(broadcasters.keys()).map((id) => ({
    id,
    ...broadcasterStreams.get(id),
  }));

  ws.send(
    JSON.stringify({
      type: 'viewer-registered',
      viewerId,
      broadcasters: activeBroadcasters,
    }),
  );
}

function handleWebRTCOffer(data) {
  const { targetId, offer, fromId, fromType } = data;
  console.log(`WebRTC offer from ${fromType} ${fromId} to ${targetId}`);

  const targetWs =
    fromType === 'viewer' ? broadcasters.get(targetId) : viewers.get(targetId);
  if (targetWs && targetWs.readyState === WebSocket.OPEN) {
    targetWs.send(
      JSON.stringify({
        type: 'webrtc-offer',
        offer,
        fromId,
        fromType,
      }),
    );
  } else {
    console.error(`Target ${targetId} not found or connection closed`);
  }
}

function handleWebRTCAnswer(data) {
  const { targetId, answer, fromId, fromType } = data;
  console.log(`WebRTC answer from ${fromType} ${fromId} to ${targetId}`);

  const targetWs =
    fromType === 'viewer' ? broadcasters.get(targetId) : viewers.get(targetId);
  if (targetWs && targetWs.readyState === WebSocket.OPEN) {
    targetWs.send(
      JSON.stringify({
        type: 'webrtc-answer',
        answer,
        fromId,
        fromType,
      }),
    );
  } else {
    console.error(`Target ${targetId} not found or connection closed`);
  }
}

function handleICECandidate(data) {
  const { targetId, candidate, fromId, fromType } = data;

  const targetWs =
    fromType === 'viewer' ? broadcasters.get(targetId) : viewers.get(targetId);
  if (targetWs && targetWs.readyState === WebSocket.OPEN) {
    targetWs.send(
      JSON.stringify({
        type: 'webrtc-ice-candidate',
        candidate,
        fromId,
        fromType,
      }),
    );
  }
}

function handleStreamRequest(data) {
  const { broadcasterId, viewerId } = data;
  console.log(
    `Stream request: viewer ${viewerId} wants broadcaster ${broadcasterId}`,
  );

  const broadcasterWs = broadcasters.get(broadcasterId);
  if (broadcasterWs && broadcasterWs.readyState === WebSocket.OPEN) {
    broadcasterWs.send(
      JSON.stringify({
        type: 'stream-request',
        viewerId,
      }),
    );
  } else {
    // Notify viewer that broadcaster is not available
    const viewerWs = viewers.get(viewerId);
    if (viewerWs && viewerWs.readyState === WebSocket.OPEN) {
      viewerWs.send(
        JSON.stringify({
          type: 'broadcaster-unavailable',
          broadcasterId,
        }),
      );
    }
  }
}

function handleStopBroadcast(ws, broadcasterId) {
  console.log(`Stopping broadcast for ${broadcasterId}`);

  broadcasters.delete(broadcasterId);
  broadcasterStreams.delete(broadcasterId);

  // Notify all viewers about broadcaster removal
  notifyViewersOfBroadcasterUpdate();
}

function notifyViewersOfBroadcasterUpdate() {
  const activeBroadcasters = Array.from(broadcasters.keys()).map((id) => ({
    id,
    ...broadcasterStreams.get(id),
  }));

  const message = JSON.stringify({
    type: 'broadcasters-updated',
    broadcasters: activeBroadcasters,
  });

  for (const [viewerId, viewerWs] of viewers) {
    if (viewerWs.readyState === WebSocket.OPEN) {
      viewerWs.send(message);
    }
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down WebRTC server...');

  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('Received SIGINT, shutting down gracefully...');
  process.emit('SIGTERM');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`WebRTC Streaming Server running on http://localhost:${PORT}`);
  console.log(`Broadcaster page: http://localhost:${PORT}/video.html`);
  console.log(`Viewer page: http://localhost:${PORT}/stream.html`);
  console.log(`Broadcasters API: http://localhost:${PORT}/broadcasters`);
  console.log('');
  console.log('🚀 Real-time WebRTC streaming with <500ms latency!');
  console.log('📁 No file storage - pure peer-to-peer streaming');
});
