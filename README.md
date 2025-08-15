# HLS Multi-Client Streaming with FFmpeg

A Node.js-based HLS streaming system that enables multiple clients to broadcast their webcam feeds over a local network (LAN) without internet connectivity. Built for macOS with FFmpeg integration.

## 🎯 Features

- **Multiple Broadcasters**: Multiple users can broadcast their webcam simultaneously
- **Round-Robin Viewing**: Viewers automatically cycle through all active streams every 5 seconds
- **HLS Streaming**: Uses HTTP Live Streaming for smooth, low-latency playback
- **Offline LAN**: Works entirely offline over your local network
- **WebSocket Communication**: Real-time communication between clients and server
- **FFmpeg Integration**: Server-side video processing and HLS generation
- **Cross-Browser Support**: Works with modern browsers (Chrome, Firefox, Safari, Edge)

## 📋 Prerequisites

- **macOS** (tested on macOS 10.15+)
- **Node.js** (version 16.0.0 or higher)
- **FFmpeg** (installed via Homebrew)
- **Modern web browser** with webcam support

## 🚀 Installation

### 1. Install FFmpeg

First, install FFmpeg using Homebrew:

```bash
# Install Homebrew if you don't have it
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install FFmpeg
brew install ffmpeg

# Verify installation
ffmpeg -version
```

### 2. Clone and Setup Project

```bash
# Clone the project (or extract if downloaded)
cd /path/to/your/project/directory

# Install Node.js dependencies
npm install

# Optional: Install nodemon for development
npm install -g nodemon
```

### 3. Project Structure

Your project should have this structure:

```
streaming-client-server/
├── server.js              # Main server file
├── package.json           # Node.js dependencies
├── README.md             # This file
└── public/               # Static files
    ├── video.html        # Broadcaster page
    ├── stream.html       # Viewer page
    └── streams/          # Generated HLS files (auto-created)
        └── {broadcasterId}/
            ├── playlist.m3u8
            └── segment_*.ts
```

## 🎬 Usage

### 1. Start the Server

```bash
# Production mode
npm start

# Development mode (with auto-restart)
npm run dev
```

The server will start on `http://localhost:3000` and display:

```
HLS Streaming Server running on http://localhost:3000
Broadcaster page: http://localhost:3000/video.html
Viewer page: http://localhost:3000/stream.html
Broadcasters API: http://localhost:3000/broadcasters
```

### 2. Broadcasting (Webcam Streaming)

1. Open `http://localhost:3000/video.html` in a web browser
2. Allow camera and microphone permissions when prompted
3. Click "Start Broadcasting"
4. Your webcam feed will be streamed to the server and converted to HLS

**Multiple Broadcasters**: Each person who wants to broadcast should open the broadcaster page on their device and start broadcasting.

### 3. Viewing Streams

1. Open `http://localhost:3000/stream.html` in any web browser
2. Click "Start Viewing"
3. The viewer will automatically cycle through all active broadcaster streams
4. Streams switch every 5 seconds (configurable in the viewer interface)

### 4. Network Access

To access from other devices on your LAN:

1. Find your Mac's IP address:

   ```bash
   ifconfig | grep "inet " | grep -v 127.0.0.1
   ```

2. Use your IP address instead of localhost:
   - Broadcaster: `http://YOUR_IP:3000/video.html`
   - Viewer: `http://YOUR_IP:3000/stream.html`

## ⚙️ Configuration

### Server Configuration

Edit `server.js` to modify:

- **Port**: Change `PORT = 3000` to your preferred port
- **HLS Segment Duration**: Modify `-hls_time 2` in FFmpeg args (default: 2 seconds)
- **Playlist Size**: Modify `-hls_list_size 10` (default: keeps 10 segments)

### FFmpeg Settings

The server uses these FFmpeg parameters for optimal streaming:

```javascript
const ffmpegArgs = [
  '-f',
  'webm', // Input format from browser
  '-i',
  'pipe:0', // Read from stdin
  '-c:v',
  'libx264', // H.264 video codec
  '-preset',
  'veryfast', // Fast encoding
  '-tune',
  'zerolatency', // Low latency
  '-c:a',
  'aac', // AAC audio codec
  '-ac',
  '2', // Stereo audio
  '-ar',
  '44100', // 44.1kHz sample rate
  '-f',
  'hls', // HLS output format
  '-hls_time',
  '2', // 2-second segments
  '-hls_list_size',
  '10', // Keep 10 segments
  '-hls_flags',
  'delete_segments', // Auto-delete old segments
];
```

### Viewer Settings

The viewer page includes these configurable options:

- **Switch Interval**: 3-15 seconds between streams
- **Auto-play**: Automatically start playing when switching streams
- **Manual Controls**: Pause auto-switching, refresh streams

## 🔧 Troubleshooting

### Common Issues

1. **"FFmpeg not found" error**:

   ```bash
   # Verify FFmpeg installation
   which ffmpeg
   ffmpeg -version

   # Reinstall if needed
   brew reinstall ffmpeg
   ```

2. **Camera permission denied**:

   - Check browser permissions in System Preferences > Security & Privacy > Camera
   - Try using HTTPS for better browser compatibility

3. **No video appears**:

   - Check browser console for errors
   - Ensure webcam is not being used by another application
   - Try refreshing the broadcaster page

4. **Network access issues**:

   - Check firewall settings on macOS
   - Ensure all devices are on the same network
   - Use IP address instead of localhost for network access

5. **High CPU usage**:

   - Reduce video resolution in broadcaster settings
   - Increase HLS segment duration
   - Limit number of concurrent broadcasters

6. **FFmpeg "Invalid data" or "EBML header parsing failed" errors**:

   - This usually indicates WebM codec compatibility issues
   - Try refreshing the broadcaster page to restart the stream
   - Check browser console for MediaRecorder errors
   - Ensure you're using a supported browser (Chrome, Firefox, Edge)
   - The system automatically falls back to different WebM codecs if available

7. **Stream not appearing in viewer**:
   - Wait 5-10 seconds for HLS segments to be generated
   - Check that FFmpeg process is running (server console logs)
   - Refresh the viewer page
   - Ensure broadcaster is actually streaming (check broadcaster page status)

### Debug Mode

Enable debug logging by modifying `server.js`:

```javascript
// Add more verbose logging
console.log('Debug: FFmpeg process started for', broadcasterId);
```

## 🔒 Security Notes

- This system is designed for **local network use only**
- No authentication is implemented
- All streams are publicly accessible on the local network
- Consider adding authentication for production use

## 📊 Performance

### Recommended Specifications

- **CPU**: Intel i5 or Apple M1 (or better)
- **RAM**: 8GB minimum
- **Network**: 1Gbps Ethernet or 802.11ac WiFi
- **Concurrent Streams**: Up to 5-10 broadcasters (depending on hardware)

### Optimization Tips

1. **Lower Resolution**: Reduce webcam resolution for better performance
2. **Faster Preset**: Use `-preset ultrafast` for lower CPU usage
3. **Network Bandwidth**: Monitor network usage with multiple streams
4. **Storage**: HLS segments are auto-deleted but monitor disk space

## 🛠️ Development

### Adding Features

The codebase is structured for easy extension:

- **Server**: `server.js` handles WebSocket connections and FFmpeg processes
- **Broadcaster**: `public/video.html` captures and sends webcam data
- **Viewer**: `public/stream.html` plays HLS streams with round-robin switching

### API Endpoints

- `GET /broadcasters` - Returns list of active broadcaster IDs
- `WebSocket /` - Handles real-time communication
- `GET /streams/{broadcasterId}/playlist.m3u8` - HLS playlist for specific broadcaster

## 📄 License

MIT License - feel free to modify and distribute.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly on macOS
5. Submit a pull request

## 📞 Support

For issues and questions:

1. Check the troubleshooting section above
2. Review browser console logs
3. Check server console output
4. Verify FFmpeg installation and version

---

**Happy Streaming! 🎥✨**
