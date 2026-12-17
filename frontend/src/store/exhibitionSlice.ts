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
  /** แสดงป้ายนิทรรศการบนผนังในฉาก 3 มิติ — ปิดไว้เป็นค่าเริ่มต้น */
  wallBoards: boolean;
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
  wallBoards: localStorage.getItem('kpl-wall-boards') === '1',
  loading: false,
  loadProgress: 0,
  error: null,
};

/**
 * ชิ้นงานที่แสดงในฉาก 3 มิติ: ห้องแสดงหลัก (ทางเข้า) ไม่มีบอร์ด · ห้องเกมมีเฉพาะเกม · บอร์ดนิทรรศการอยู่ในโซน/ห้องอื่น
 * (ข้อมูลของห้องแสดงหลัก เช่น ป้ายดอกไม้ ยังใช้ในหน้าเว็บ "สวนดอกไม้" ตามเดิม)
 */
export const showsIn3D = (roomSlug: string | undefined, exhibitSlug: string) =>
  /zone-intro/.test(roomSlug ?? '') ? false : /zone-game/.test(roomSlug ?? '') ? /^game-/.test(exhibitSlug) : true;

function for3D(exhibition: Exhibition, exhibits: Exhibit[], hotspots: Hotspot[]) {
  const slugOf = new Map(exhibition.rooms.map((r) => [r.id, r.slug]));
  const shown = exhibits.filter((e) => showsIn3D(slugOf.get(e.room_id), e.slug));
  const ids = new Set(shown.map((e) => e.id));
  return { exhibits: shown, hotspots: hotspots.filter((h) => ids.has(h.exhibit_id)) };
}

export const fetchExhibition = createAsyncThunk(
  'exhibition/fetch',
  async (idOrSlug: string) => {
    const exhibition = await api.getExhibition(idOrSlug);
    const [hotspots, exhibits] = await Promise.all([
      api.getExhibitionHotspots(exhibition.id),
      api.getExhibitionExhibits(exhibition.id),
    ]);
    return { exhibition, ...for3D(exhibition, exhibits, hotspots) };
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
    setWallBoards(state, action: PayloadAction<boolean>) {
      state.wallBoards = action.payload;
      localStorage.setItem('kpl-wall-boards', action.payload ? '1' : '0');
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
        const prevRoomId = state.currentRoomId;
        const sameExhibition = state.exhibition?.id === action.payload.exhibition.id;
        const prevFloor = state.currentFloor;
        state.exhibition = action.payload.exhibition;
        state.hotspots = action.payload.hotspots;
        state.exhibits = action.payload.exhibits;
        // เปลี่ยนภาษา (ดึงนิทรรศการเดิมใหม่): คงห้อง/ชั้นที่ผู้ชมอยู่ ไม่เด้งกลับห้องแรก
        const keep = sameExhibition && action.payload.exhibition.rooms.some((r) => r.id === prevRoomId);
        state.currentFloor = keep ? prevFloor : (action.payload.exhibition.floors[0] ?? 1);
        state.currentRoomId = keep ? prevRoomId : (action.payload.exhibition.rooms[0]?.id ?? null);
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

export const { closeExhibit, setCurrentRoom, setFloor, setQuality, setWallBoards, setLoadProgress } = slice.actions;
export default slice.reducer;
