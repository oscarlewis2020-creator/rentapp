import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { supabase } from "../db/supabase";
import { logOutUser } from "./authSlice";

export interface LandlordProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  smsCredits?: number;
  role: string;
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
  "landlord/fetchLandlordProfile",
  async (landlordId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", landlordId)
      .single();

    if (error) throw new Error(error.message);
    return {
      id: data.id,
      email: data.email,
      fullName: data.full_name ?? null,
      phoneNumber: data.phone_number ?? null,
      role: data.role,
    } as LandlordProfile;
  },
);

const landlordSlice = createSlice({
  name: "landlord",
  initialState,
  reducers: {},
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
        state.error = action.error.message ?? "Failed to fetch profile";
      })
      .addCase(logOutUser.fulfilled, () => initialState);
  },
});

export default landlordSlice.reducer;
