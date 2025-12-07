const { createApp, ref, onMounted, onUnmounted, nextTick, watch } = Vue;

createApp({
  setup() {
    const loading = ref(true);
    const room = ref(null);
    const messages = ref([]);
    const consensus = ref({});
    const nickname = ref('');
    const mode = ref('spectator');
    const odId = ref('');
    const newMessage = ref('');
    const error = ref('');
    const sending = ref(false);
    const activating = ref(false);
    const chatContainer = ref(null);
    const consensusCanvas = ref(null);
    
    let eventSource = null;
    let canvasCtx = null;

    const urlParams = new URLSearchParams(window.location.search);
    const roomId = urlParams.get('id');
    const spectateMode = urlParams.get('spectate') === '1';
    const isSpectating = ref(spectateMode);

    const formatTime = (date) => {
      return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const getBubbleClass = (msg) => {
      const classes = [];
      if (msg.mood === 'positive') classes.push('chat-bubble-success');
      else if (msg.mood === 'negative') classes.push('chat-bubble-error');
      else if (msg.mood === 'curious') classes.push('chat-bubble-info');
      return classes.join(' ');
    };

    const scrollToBottom = async () => {
      await nextTick();
      if (chatContainer.value) {
        chatContainer.value.scrollTop = chatContainer.value.scrollHeight;
      }
    };

    const loadRoom = async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}`);
        if (!res.ok) {
          room.value = null;
          return;
        }
        room.value = await res.json();
        document.title = `${room.value.topic} - Thread Squares`;
      } catch (err) {
        console.error('Failed to load room:', err);
        room.value = null;
      }
    };

    const loadMessages = async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}/messages`);
        const data = await res.json();
        messages.value = data.messages || [];
        scrollToBottom();
      } catch (err) {
        console.error('Failed to load messages:', err);
      }
    };

    const loadConsensus = async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}/consensus`);
        consensus.value = await res.json();
        drawConsensusMap();
      } catch (err) {
        console.error('Failed to load consensus:', err);
      }
    };

    const spectateRoom = async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}/spectate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include'
        });
        
        if (!res.ok) {
          throw new Error('Failed to spectate room');
        }
        
        const data = await res.json();
        odId.value = data.odId;
        mode.value = 'spectator';
        isSpectating.value = true;
      } catch (err) {
        console.error('Failed to spectate room:', err);
      }
    };

    const joinRoom = async () => {
      try {
        const res = await fetch(`/api/rooms/${roomId}/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include'
        });
        
        if (!res.ok) {
          throw new Error('Failed to join room');
        }
        
        const data = await res.json();
        nickname.value = data.nickname;
        mode.value = data.mode;
        odId.value = data.odId;
        isSpectating.value = false;
      } catch (err) {
        console.error('Failed to join room:', err);
        error.value = 'Failed to join room';
      }
    };

    const joinAsParticipant = async () => {
      await joinRoom();
      if (nickname.value) {
        await activate();
      }
    };

    const activate = async () => {
      activating.value = true;
      try {
        const res = await fetch(`/api/rooms/${roomId}/activate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include'
        });
        
        if (!res.ok) {
          throw new Error('Failed to activate');
        }
        
        const data = await res.json();
        mode.value = data.mode;
      } catch (err) {
        error.value = err.message;
      } finally {
        activating.value = false;
      }
    };

    const sendMessage = async () => {
      if (!newMessage.value.trim() || sending.value) return;
      
      sending.value = true;
      try {
        const res = await fetch(`/api/rooms/${roomId}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ text: newMessage.value.trim() })
        });
        
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to send message');
        }
        
        newMessage.value = '';
      } catch (err) {
        error.value = err.message;
      } finally {
        sending.value = false;
      }
    };

    const connectSSE = () => {
      eventSource = new EventSource(`/api/rooms/${roomId}/stream`);
      
      eventSource.addEventListener('message', (e) => {
        const data = JSON.parse(e.data);
        if (data.type === 'message') {
          messages.value.push(data.payload);
          scrollToBottom();
        }
      });
      
      eventSource.addEventListener('consensus_point', (e) => {
        const data = JSON.parse(e.data);
        if (data.payload) {
          if (!consensus.value.points) consensus.value.points = [];
          consensus.value.points.push(data.payload);
          consensus.value.messageCount = (consensus.value.messageCount || 0) + 1;
          drawConsensusMap();
        }
      });
      
      eventSource.addEventListener('user_joined', (e) => {
        const data = JSON.parse(e.data);
        if (room.value) {
          room.value.onlineCount = (room.value.onlineCount || 0) + 1;
        }
      });
      
      eventSource.addEventListener('user_left', (e) => {
        const data = JSON.parse(e.data);
        if (room.value && room.value.onlineCount > 0) {
          room.value.onlineCount--;
        }
      });
      
      eventSource.onerror = () => {
        console.warn('SSE connection error, reconnecting...');
        eventSource.close();
        setTimeout(connectSSE, 3000);
      };
    };

    const initCanvas = () => {
      if (consensusCanvas.value) {
        canvasCtx = consensusCanvas.value.getContext('2d');
        drawConsensusMap();
      }
    };

    const drawConsensusMap = () => {
      if (!canvasCtx) return;
      
      const canvas = consensusCanvas.value;
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      
      // Clear canvas
      canvasCtx.clearRect(0, 0, width, height);
      
      // Draw grid
      canvasCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      canvasCtx.lineWidth = 1;
      
      // Vertical center line
      canvasCtx.beginPath();
      canvasCtx.moveTo(centerX, 0);
      canvasCtx.lineTo(centerX, height);
      canvasCtx.stroke();
      
      // Horizontal center line
      canvasCtx.beginPath();
      canvasCtx.moveTo(0, centerY);
      canvasCtx.lineTo(width, centerY);
      canvasCtx.stroke();
      
      // Draw quadrant labels
      canvasCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      canvasCtx.font = '10px sans-serif';
      canvasCtx.fillText('Agree+', width - 45, 15);
      canvasCtx.fillText('Disagree-', 5, 15);
      canvasCtx.fillText('Positive', 5, height - 5);
      canvasCtx.fillText('Negative', 5, 25);
      
      const points = consensus.value.points || [];
      
      // Draw points with some jitter for overlapping
      const pointCounts = {};
      points.forEach((point, i) => {
        const key = `${point.x},${point.y}`;
        pointCounts[key] = (pointCounts[key] || 0) + 1;
        
        // Convert coordinates (-1 to 1) to canvas pixels
        const jitter = (Math.random() - 0.5) * 10;
        const x = centerX + (point.x * (width / 2 - 20)) + jitter;
        const y = centerY - (point.y * (height / 2 - 20)) + jitter;
        
        // Determine color based on mood
        let color = 'rgba(148, 163, 184, 0.7)'; // neutral gray
        if (point.y > 0.3) color = 'rgba(34, 197, 94, 0.7)'; // positive green
        else if (point.y < -0.3) color = 'rgba(239, 68, 68, 0.7)'; // negative red
        else if (point.y > 0) color = 'rgba(59, 130, 246, 0.7)'; // curious blue
        
        canvasCtx.beginPath();
        canvasCtx.arc(x, y, 6, 0, Math.PI * 2);
        canvasCtx.fillStyle = color;
        canvasCtx.fill();
        
        // Fade older points
        const age = (points.length - i) / points.length;
        canvasCtx.globalAlpha = 0.3 + (age * 0.7);
      });
      
      canvasCtx.globalAlpha = 1;
      
      // Draw center point (average)
      if (consensus.value.center) {
        const cx = centerX + (consensus.value.center.x * (width / 2 - 20));
        const cy = centerY - (consensus.value.center.y * (height / 2 - 20));
        
        canvasCtx.beginPath();
        canvasCtx.arc(cx, cy, 10, 0, Math.PI * 2);
        canvasCtx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        canvasCtx.lineWidth = 2;
        canvasCtx.stroke();
        
        canvasCtx.beginPath();
        canvasCtx.arc(cx, cy, 4, 0, Math.PI * 2);
        canvasCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        canvasCtx.fill();
      }
    };

    onMounted(async () => {
      if (!roomId) {
        loading.value = false;
        return;
      }
      
      await loadRoom();
      
      if (room.value) {
        // If spectate mode, just spectate, otherwise join
        if (spectateMode) {
          await spectateRoom();
        } else {
          await joinRoom();
        }
        
        await Promise.all([
          loadMessages(),
          loadConsensus()
        ]);
        
        initCanvas();
        connectSSE();
      }
      
      loading.value = false;
    });

    onUnmounted(() => {
      if (eventSource) {
        eventSource.close();
      }
    });

    // Redraw canvas when consensus changes
    watch(consensus, () => {
      drawConsensusMap();
    }, { deep: true });

    return {
      loading,
      room,
      messages,
      consensus,
      nickname,
      mode,
      isSpectating,
      newMessage,
      error,
      sending,
      activating,
      chatContainer,
      consensusCanvas,
      formatTime,
      getBubbleClass,
      activate,
      sendMessage,
      joinAsParticipant
    };
  }
}).mount('#app');
