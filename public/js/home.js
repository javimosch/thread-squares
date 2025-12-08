const { createApp, ref, onMounted } = Vue;

createApp({
  setup() {
    const rooms = ref([]);
    const feed = ref([]);
    const stats = ref(null);
    const recentClosed = ref([]);
    const loading = ref(true);
    const creating = ref(false);
    const newTopic = ref('');
    const visibility = ref('unlisted');
    const roomCode = ref('');
    const error = ref('');

    const loadFeed = async () => {
      try {
        const res = await fetch('/api/feed');
        const data = await res.json();
        feed.value = data.rooms || [];
        stats.value = data.stats || null;
        recentClosed.value = data.recentClosed || [];
      } catch (err) {
        console.error('Failed to load feed:', err);
      }
    };

    const loadRooms = async () => {
      loading.value = true;
      try {
        const res = await fetch('/api/rooms');
        const data = await res.json();
        rooms.value = data.rooms || [];
      } catch (err) {
        error.value = 'Failed to load rooms';
        console.error(err);
      } finally {
        loading.value = false;
      }
    };

    const createRoom = async () => {
      if (!newTopic.value.trim()) return;
      
      creating.value = true;
      try {
        const res = await fetch('/api/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            topic: newTopic.value.trim(),
            visibility: visibility.value
          })
        });
        
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to create room');
        }
        
        const room = await res.json();
        window.location.href = `/room?id=${room.id}`;
      } catch (err) {
        error.value = err.message;
      } finally {
        creating.value = false;
      }
    };

    const joinByCode = () => {
      const code = roomCode.value.trim().toLowerCase();
      if (code.length > 0) {
        window.location.href = `/room?id=${code}`;
      }
    };

    onMounted(() => {
      loadFeed();
      loadRooms();
      // Auto-refresh
      setInterval(loadFeed, 15000);
      setInterval(loadRooms, 30000);
    });

    return {
      rooms,
      feed,
      stats,
      recentClosed,
      loading,
      creating,
      newTopic,
      visibility,
      roomCode,
      error,
      loadFeed,
      loadRooms,
      createRoom,
      joinByCode
    };
  }
}).mount('#app');
