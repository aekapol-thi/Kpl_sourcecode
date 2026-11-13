import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '@/services/api';
import type { Exhibit, Exhibition, Hotspot, Quality } from '@/types';

interface ExhibitionState {
  exhibition: Exhibition | null;
  hotspots: Hotspot[];
  exhibits: Exhibit[];
  activeExhibit: Exhibit | null;
  currentRoomId: string | null;
  currentFloor: number;
  quality: Quality;
  loading: boolean;
  loadProgress: number;
  error: string | null;
}

const initialState: ExhibitionState = {
  exhibition: null,
  hotspots: [],
  exhibits: [],
  activeExhibit: null,
  currentRoomId: null,
  currentFloor: 1,
  quality: (localStorage.getItem('kpi-quality') as Quality) ?? 'high',
  loading: false,
  loadProgress: 0,
  error: null,
};

export const fetchExhibition = createAsyncThunk(
  'exhibition/fetch',
  async (idOrSlug: string) => {
    const exhibition = await api.getExhibition(idOrSlug);
    const [hotspots, exhibits] = await Promise.all([
      api.getExhibitionHotspots(exhibition.id),
      api.getExhibitionExhibits(exhibition.id),
    ]);
    return { exhibition, hotspots, exhibits };
  }
);

export const openExhibit = createAsyncThunk('exhibition/openExhibit', async (id: string) => {
  const exhibit = await api.getExhibit(id);
  void api.track([{ event_type: 'view_exhibit', exhibit_id: exhibit.id, room_id: exhibit.room_id }]);
  return exhibit;
});

const slice = createSlice({
  name: 'exhibition',
  initialState,
  reducers: {
    closeExhibit(state) {
      state.activeExhibit = null;
    },
    setCurrentRoom(state, action: PayloadAction<string | null>) {
      if (state.currentRoomId !== action.payload) {
        state.currentRoomId = action.payload;
        // ชั้นที่แสดงบนแผนผัง/ปุ่มชั้น ต้องตามห้องที่ผู้ชมอยู่จริงเสมอ
        const room = state.exhibition?.rooms.find((r) => r.id === action.payload);
        if (room) state.currentFloor = room.floor_level;
        if (action.payload) void api.track([{ event_type: 'enter_room', room_id: action.payload }]);
      }
    },
    setFloor(state, action: PayloadAction<number>) {
      state.currentFloor = action.payload;
    },
    setQuality(state, action: PayloadAction<Quality>) {
      state.quality = action.payload;
      localStorage.setItem('kpi-quality', action.payload);
    },
    setLoadProgress(state, action: PayloadAction<number>) {
      state.loadProgress = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchExhibition.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchExhibition.fulfilled, (state, action) => {
        state.loading = false;
        state.exhibition = action.payload.exhibition;
        state.hotspots = action.payload.hotspots;
        state.exhibits = action.payload.exhibits;
        state.currentFloor = action.payload.exhibition.floors[0] ?? 1;
        state.currentRoomId = action.payload.exhibition.rooms[0]?.id ?? null;
      })
      .addCase(fetchExhibition.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message ?? 'error';
      })
      .addCase(openExhibit.fulfilled, (state, action) => {
        state.activeExhibit = action.payload;
      });
  },
});

export const { closeExhibit, setCurrentRoom, setFloor, setQuality, setLoadProgress } = slice.actions;
export default slice.reducer;
