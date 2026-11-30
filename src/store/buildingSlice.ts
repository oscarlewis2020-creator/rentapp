import type { BuildingFormValues } from "@/components/roles/landlord/LandlordBuildingFormScreen";
import type { BuildingItem } from "@/components/ui/landlord/units/BuildingPickerModal";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";

export type BuildingRecord = BuildingItem & BuildingFormValues;

interface BuildingState {
  items: BuildingRecord[];
  selectedBuildingId: string | null;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
}

const initialState: BuildingState = {
  items: [],
  selectedBuildingId: null,
  isLoading: false,
  isSaving: false,
  error: null,
};

export const fetchBuildings = createAsyncThunk(
  "building/fetchBuildings",
  async (records: BuildingRecord[]) => {
    return records;
  },
);

export const createBuildingRecord = createAsyncThunk(
  "building/createBuildingRecord",
  async (values: BuildingFormValues) => {
    const newRecord: BuildingRecord = {
      id: `b_${Date.now()}`,
      name: values.buildingName,
      ...values,
    };
    return newRecord;
  },
);

export const updateBuildingRecord = createAsyncThunk(
  "building/updateBuildingRecord",
  async ({
    buildingId,
    values,
  }: {
    buildingId: string;
    values: BuildingFormValues;
  }) => {
    const updated: BuildingRecord = {
      id: buildingId,
      name: values.buildingName,
      ...values,
    };
    return updated;
  },
);

const buildingSlice = createSlice({
  name: "building",
  initialState,
  reducers: {
    selectBuilding: (state, action: PayloadAction<string>) => {
      state.selectedBuildingId = action.payload;
    },
    clearBuildingState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBuildings.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchBuildings.fulfilled, (state, action) => {
        state.isLoading = false;
        state.items = action.payload;
        if (!state.selectedBuildingId && action.payload.length > 0) {
          state.selectedBuildingId = action.payload[0].id;
        }
      })
      .addCase(fetchBuildings.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? "Failed to fetch buildings";
      })
      .addCase(createBuildingRecord.pending, (state) => {
        state.isSaving = true;
        state.error = null;
      })
      .addCase(createBuildingRecord.fulfilled, (state, action) => {
        state.isSaving = false;
        state.items.push(action.payload);
        state.selectedBuildingId = action.payload.id;
      })
      .addCase(createBuildingRecord.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.error.message ?? "Failed to create building";
      })
      .addCase(updateBuildingRecord.pending, (state) => {
        state.isSaving = true;
        state.error = null;
      })
      .addCase(updateBuildingRecord.fulfilled, (state, action) => {
        state.isSaving = false;
        state.items = state.items.map((b) =>
          b.id === action.payload.id ? action.payload : b,
        );
      })
      .addCase(updateBuildingRecord.rejected, (state, action) => {
        state.isSaving = false;
        state.error = action.error.message ?? "Failed to update building";
      });
  },
});

export const { selectBuilding, clearBuildingState } = buildingSlice.actions;
export default buildingSlice.reducer;
