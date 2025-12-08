const { createApp, ref, onMounted } = Vue;

createApp({
  setup() {
    const rooms = ref([]);
    const feed = ref([]);
    const stats = ref(null);
    const recentClosed = ref([]);
    const activeTab = ref('feed'); // 'feed' | 'rooms' | 'closed'
    const closedRooms = ref([]);
    const outcomeFeed = ref([]);
    const outcomeFeedPage = ref(1);
    const hasMoreOutcomes = ref(true);
    const outcomeSearchQuery = ref('');
    const outcomeLoading = ref(false);
    const feedPage = ref(1);
    const roomsPage = ref(1);
    const closedRoomsPage = ref(1);
    const hasMoreFeed = ref(true);
    const hasMoreRooms = ref(true);
    const hasMoreClosedRooms = ref(true);
    const loading = ref(true);
    const creating = ref(false);
    const newTopic = ref('');
    const visibility = ref('unlisted');
    const roomCode = ref('');
    const error = ref('');

    const loadFeed = async ({ page = 1, append = false } = {}) => {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '10'
        });
        const res = await fetch(`/api/feed?${params.toString()}`);
        const data = await res.json();
        const newRooms = data.rooms || [];

        if (append) {
          feed.value = [...feed.value, ...newRooms];
        } else {
          feed.value = newRooms;
        }

        stats.value = data.stats || null;
        recentClosed.value = data.recentClosed || [];

        const pagination = data.pagination || {};
        const hasMore = !!pagination.hasMore;
        hasMoreFeed.value = hasMore;
        feedPage.value = page;
      } catch (err) {
        console.error('Failed to load feed:', err);
      }
    };

    const loadOutcomeFeed = async ({ page = 1, append = false, q = '' } = {}) => {
      outcomeLoading.value = true;
      try {
        const params = new URLSearchParams({
          limit: '10',
          offset: String((page - 1) * 10)
        });

        let url = '/api/outcomes';
        if (q && q.trim().length > 0) {
          params.set('q', q.trim());
          url = '/api/outcomes/search';
        }

        const res = await fetch(`${url}?${params.toString()}`);
        const data = await res.json();
        const items = data.outcomes || [];

        if (append) {
          outcomeFeed.value = [...outcomeFeed.value, ...items];
        } else {
          outcomeFeed.value = items;
        }

        const hasMore = !!data.hasMore;
        hasMoreOutcomes.value = hasMore;
        outcomeFeedPage.value = page;
      } catch (err) {
        console.error('Failed to load outcomes:', err);
      } finally {
        outcomeLoading.value = false;
      }
    };

    const loadRooms = async ({ page = 1, append = false } = {}) => {
      loading.value = true;
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '10'
        });
        const res = await fetch(`/api/rooms?${params.toString()}`);
        const data = await res.json();
        const newRooms = data.rooms || [];

        if (append) {
          rooms.value = [...rooms.value, ...newRooms];
        } else {
          rooms.value = newRooms;
        }

        const pagination = data.pagination || {};
        const hasMore = !!pagination.hasMore;
        hasMoreRooms.value = hasMore;
        roomsPage.value = page;
      } catch (err) {
        error.value = 'Failed to load rooms';
        console.error(err);
      } finally {
        loading.value = false;
      }
    };

    const loadClosedRooms = async ({ page = 1, append = false } = {}) => {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: '10'
        });
        const res = await fetch(`/api/rooms/inactive?${params.toString()}`);
        const data = await res.json();
        const newRooms = data.rooms || [];

        if (append) {
          closedRooms.value = [...closedRooms.value, ...newRooms];
        } else {
          closedRooms.value = newRooms;
        }

        const pagination = data.pagination || {};
        const hasMore = !!pagination.hasMore;
        hasMoreClosedRooms.value = hasMore;
        closedRoomsPage.value = page;
      } catch (err) {
        console.error('Failed to load inactive rooms:', err);
      }
    };

    const loadMoreFeed = () => {
      if (!hasMoreFeed.value) return;
      const nextPage = feedPage.value + 1;
      loadFeed({ page: nextPage, append: true });
    };

    const loadMoreOutcomes = () => {
      if (!hasMoreOutcomes.value) return;
      const nextPage = outcomeFeedPage.value + 1;
      loadOutcomeFeed({ page: nextPage, append: true, q: outcomeSearchQuery.value });
    };

    const loadMoreRooms = () => {
      if (!hasMoreRooms.value) return;
      const nextPage = roomsPage.value + 1;
      loadRooms({ page: nextPage, append: true });
    };

    const loadMoreClosedRooms = () => {
      if (!hasMoreClosedRooms.value) return;
      const nextPage = closedRoomsPage.value + 1;
      loadClosedRooms({ page: nextPage, append: true });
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
      loadFeed({ page: 1 });
      loadRooms({ page: 1 });
      loadClosedRooms({ page: 1 });
      loadOutcomeFeed({ page: 1 });
      // Auto-refresh
      setInterval(() => loadFeed({ page: 1 }), 15000);
      setInterval(() => loadRooms({ page: 1 }), 30000);
      setInterval(() => loadOutcomeFeed({ page: 1, q: outcomeSearchQuery.value }), 60000);
    });

    return {
      rooms,
      feed,
      stats,
      recentClosed,
      activeTab,
      feedPage,
      roomsPage,
      closedRooms,
      closedRoomsPage,
      outcomeFeed,
      outcomeFeedPage,
      hasMoreFeed,
      hasMoreRooms,
      hasMoreClosedRooms,
      hasMoreOutcomes,
      outcomeSearchQuery,
      outcomeLoading,
      loading,
      creating,
      newTopic,
      visibility,
      roomCode,
      error,
      loadFeed,
      loadRooms,
      loadClosedRooms,
      loadMoreFeed,
      loadMoreOutcomes,
      loadMoreRooms,
      loadMoreClosedRooms,
      loadOutcomeFeed,
      createRoom,
      joinByCode
    };
  }
}).mount('#app');
