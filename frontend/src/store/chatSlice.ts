import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '@/services/api';
import type { ChatMessage } from '@/types';
import type { RootState } from './index';

interface ChatState {
  open: boolean;
  minimized: boolean;
  messages: ChatMessage[];
  suggestions: string[];
  sending: boolean;
  error: string | null;
}

const initialState: ChatState = {
  open: false,
  minimized: false,
  messages: [],
  suggestions: [],
  sending: false,
  error: null,
};

export const sendMessage = createAsyncThunk<
  { userMessage: ChatMessage; reply: ChatMessage; suggestions: string[] },
  string,
  { state: RootState }
>('chat/send', async (text, { getState }) => {
  const { exhibition } = getState();
  const userMessage: ChatMessage = {
    id: crypto.randomUUID(),
    role: 'user',
    content: text,
  };

  const res = await api.sendChatMessage({
    message: text,
    room_id: exhibition.currentRoomId ?? undefined,
    exhibit_id: exhibition.activeExhibit?.id,
  });

  return {
    userMessage,
    reply: { id: crypto.randomUUID(), role: 'assistant', content: res.reply },
    suggestions: res.suggestions,
  };
});

export const loadHistory = createAsyncThunk('chat/loadHistory', async () => {
  const rows = await api.getChatHistory();
  return rows.map((r) => ({
    id: r.id,
    role: r.role === 'assistant' ? ('assistant' as const) : ('user' as const),
    content: r.content,
    created_at: r.created_at,
  }));
});

export const clearHistory = createAsyncThunk('chat/clear', async () => {
  await api.clearChatHistory();
});

const slice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    toggleChat(state, action: PayloadAction<boolean | undefined>) {
      state.open = action.payload ?? !state.open;
      if (state.open) state.minimized = false;
    },
    toggleMinimize(state) {
      state.minimized = !state.minimized;
    },
    setSuggestions(state, action: PayloadAction<string[]>) {
      state.suggestions = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sendMessage.pending, (state, action) => {
        state.sending = true;
        state.error = null;
        state.messages.push({ id: crypto.randomUUID(), role: 'user', content: action.meta.arg });
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        state.sending = false;
        state.messages.push(action.payload.reply);
        state.suggestions = action.payload.suggestions;
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.sending = false;
        state.error = action.error.message ?? 'error';
        const last = state.messages[state.messages.length - 1];
        if (last?.role === 'user') last.failed = true;
      })
      .addCase(loadHistory.fulfilled, (state, action) => {
        state.messages = action.payload;
      })
      .addCase(clearHistory.fulfilled, (state) => {
        state.messages = [];
      });
  },
});

export const { toggleChat, toggleMinimize, setSuggestions } = slice.actions;
export default slice.reducer;
