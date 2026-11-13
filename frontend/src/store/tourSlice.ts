import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '@/services/api';
import type { Tour } from '@/types';

interface TourState {
  tours: Tour[];
  active: Tour | null;
  stepIndex: number;
  playing: boolean;
  loading: boolean;
}

const initialState: TourState = {
  tours: [],
  active: null,
  stepIndex: 0,
  playing: false,
  loading: false,
};

export const fetchTours = createAsyncThunk('tour/fetchAll', (exhibitionId?: string) =>
  api.listTours(exhibitionId)
);

export const startTour = createAsyncThunk('tour/start', async (id: string) => {
  const tour = await api.getTour(id);
  void api.track([{ event_type: 'tour_start', payload: { tour_id: tour.id } }]);
  return tour;
});

/** ดึงคำแปลของทัวร์ที่กำลังเล่นอยู่ใหม่ตอนสลับภาษา — ไม่รีเซ็ต step/playing เหมือน startTour */
export const refreshActiveTour = createAsyncThunk('tour/refreshActive', (id: string) => api.getTour(id));

const slice = createSlice({
  name: 'tour',
  initialState,
  reducers: {
    nextStep(state) {
      if (state.active && state.stepIndex < state.active.steps.length - 1) {
        state.stepIndex += 1;
      } else if (state.active) {
        state.playing = false;
        void api.track([{ event_type: 'tour_complete', payload: { tour_id: state.active.id } }]);
      }
    },
    previousStep(state) {
      state.stepIndex = Math.max(0, state.stepIndex - 1);
    },
    goToStep(state, action: PayloadAction<number>) {
      state.stepIndex = action.payload;
    },
    setPlaying(state, action: PayloadAction<boolean>) {
      state.playing = action.payload;
    },
    stopTour(state) {
      state.active = null;
      state.stepIndex = 0;
      state.playing = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTours.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchTours.fulfilled, (state, action) => {
        state.loading = false;
        state.tours = action.payload;
      })
      .addCase(fetchTours.rejected, (state) => {
        state.loading = false;
      })
      .addCase(startTour.fulfilled, (state, action) => {
        state.active = action.payload;
        state.stepIndex = 0;
        state.playing = true;
      })
      .addCase(refreshActiveTour.fulfilled, (state, action) => {
        // เก็บ stepIndex/playing เดิมไว้ แค่รีเฟรชเนื้อหาให้ตรงภาษาใหม่
        if (state.active) state.active = action.payload;
      });
  },
});

export const { nextStep, previousStep, goToStep, setPlaying, stopTour } = slice.actions;
export default slice.reducer;
