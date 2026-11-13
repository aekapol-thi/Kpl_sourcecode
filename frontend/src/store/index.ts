import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import exhibitionReducer from './exhibitionSlice';
import chatReducer from './chatSlice';
import tourReducer from './tourSlice';

export const store = configureStore({
  reducer: {
    exhibition: exhibitionReducer,
    chat: chatReducer,
    tour: tourReducer,
  },
  middleware: (getDefault) => getDefault({ serializableCheck: false }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
