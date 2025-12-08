const { createApp, ref, onMounted } = Vue;

createApp({
  setup() {
    const loading = ref(true);
    const loadingOutcomes = ref(false);
    const roomMeta = ref(null);
    const outcomes = ref([]);

    const urlParams = new URLSearchParams(window.location.search);
    const roomId = urlParams.get('id');

    const loadMeta = async () => {
      if (!roomId) {
        loading.value = false;
        return;
      }
      try {
        const res = await fetch(`/api/rooms/${roomId}/meta`);
        if (!res.ok) {
          roomMeta.value = null;
          return;
        }
        roomMeta.value = await res.json();
        document.title = `${roomMeta.value.topic} - Summary - Thread Squares`;
      } catch (err) {
        console.error('Failed to load room meta:', err);
        roomMeta.value = null;
      } finally {
        loading.value = false;
      }
    };

    const loadOutcomes = async () => {
      if (!roomId) return;
      loadingOutcomes.value = true;
      try {
        const res = await fetch(`/api/rooms/${roomId}/outcomes`);
        if (!res.ok) return;
        const data = await res.json();
        outcomes.value = data.outcomes || [];
      } catch (err) {
        console.error('Failed to load outcomes:', err);
      } finally {
        loadingOutcomes.value = false;
      }
    };

    onMounted(async () => {
      await loadMeta();
      if (roomMeta.value) {
        await loadOutcomes();
      }
    });

    return {
      loading,
      loadingOutcomes,
      roomMeta,
      outcomes
    };
  }
}).mount('#app');
