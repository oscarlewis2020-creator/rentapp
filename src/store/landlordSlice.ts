import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface LandlordProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  smsCredits?: number;
}

interface LandlordState {
  profile: LandlordProfile | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: LandlordState = {
  profile: null,
  isLoading: false,
  error: null,
};

export const fetchLandlordProfile = createAsyncThunk(
  "landlord/fetchProfile",
  async (userId: string) => {
    // Replace with your API / Supabase query
    return {
      id: userId,
      fullName: "Landlord Account",
      email: "",
      smsCredits: 0,
    } as LandlordProfile;
  },
);

const landlordSlice = createSlice({
  name: "landlord",
  initialState,
  reducers: {
    setLandlordProfile: (
      state,
      action: PayloadAction<LandlordProfile | null>,
    ) => {
      state.profile = action.payload;
    },
    setSmsCredits: (state, action: PayloadAction<number>) => {
      if (state.profile) {
        state.profile.smsCredits = action.payload;
      }
    },
    clearLandlordState: (state) => {
      state.profile = null;
      state.error = null;
      state.isLoading = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLandlordProfile.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchLandlordProfile.fulfilled, (state, action) => {
        state.isLoading = false;
        state.profile = action.payload;
      })
      .addCase(fetchLandlordProfile.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? "Failed to load landlord profile";
      });
  },
});

export const { setLandlordProfile, setSmsCredits, clearLandlordState } =
  landlordSlice.actions;
export default landlordSlice.reducer;
