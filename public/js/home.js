const { createApp, ref, onMounted } = Vue;

createApp({
  setup() {
    const rooms = ref([]);
    const loading = ref(true);
    const creating = ref(false);
    const newTopic = ref('');
    const roomCode = ref('');
    const error = ref('');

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
          body: JSON.stringify({ topic: newTopic.value.trim() })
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
      loadRooms();
      // Auto-refresh every 30 seconds
      setInterval(loadRooms, 30000);
    });

    return {
      rooms,
      loading,
      creating,
      newTopic,
      roomCode,
      error,
      loadRooms,
      createRoom,
      joinByCode
    };
  }
}).mount('#app');
