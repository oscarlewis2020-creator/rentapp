import type { UnitItem } from "@/components/ui/landlord/units/UnitCard";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";

interface UnitState {
  byBuildingId: Record<string, UnitItem[]>;
  selectedUnitId: string | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: UnitState = {
  byBuildingId: {},
  selectedUnitId: null,
  isLoading: false,
  error: null,
};

export const loadUnitsForBuilding = createAsyncThunk(
  "unit/loadUnitsForBuilding",
  async ({ buildingId, units }: { buildingId: string; units: UnitItem[] }) => {
    return { buildingId, units };
  },
);

const unitSlice = createSlice({
  name: "unit",
  initialState,
  reducers: {
    selectUnit: (state, action: PayloadAction<string | null>) => {
      state.selectedUnitId = action.payload;
    },
    upsertUnit: (
      state,
      action: PayloadAction<{ buildingId: string; unit: UnitItem }>,
    ) => {
      const { buildingId, unit } = action.payload;
      const list = state.byBuildingId[buildingId] ?? [];
      const exists = list.some((u) => u.id === unit.id);
      state.byBuildingId[buildingId] = exists
        ? list.map((u) => (u.id === unit.id ? unit : u))
        : [...list, unit];
    },
    deleteUnitById: (
      state,
      action: PayloadAction<{ buildingId: string; unitId: string }>,
    ) => {
      const { buildingId, unitId } = action.payload;
      const list = state.byBuildingId[buildingId] ?? [];
      state.byBuildingId[buildingId] = list.filter((u) => u.id !== unitId);
      if (state.selectedUnitId === unitId) {
        state.selectedUnitId = null;
      }
    },
    toggleUnitHiddenFlag: (
      state,
      action: PayloadAction<{ buildingId: string; unitId: string }>,
    ) => {
      const { buildingId, unitId } = action.payload;
      const list = state.byBuildingId[buildingId] ?? [];
      state.byBuildingId[buildingId] = list.map((u) =>
        u.id === unitId ? { ...u, isHidden: !u.isHidden } : u,
      );
    },
    setUnitRentValue: (
      state,
      action: PayloadAction<{
        buildingId: string;
        unitId: string;
        formattedRent: string;
      }>,
    ) => {
      const { buildingId, unitId, formattedRent } = action.payload;
      const list = state.byBuildingId[buildingId] ?? [];
      state.byBuildingId[buildingId] = list.map((u) =>
        u.id === unitId ? { ...u, rent: formattedRent } : u,
      );
    },
    setUnitImagesList: (
      state,
      action: PayloadAction<{
        buildingId: string;
        unitId: string;
        images: string[];
      }>,
    ) => {
      const { buildingId, unitId, images } = action.payload;
      const list = state.byBuildingId[buildingId] ?? [];
      state.byBuildingId[buildingId] = list.map((u) =>
        u.id === unitId ? { ...u, images } : u,
      );
    },
    clearUnitState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadUnitsForBuilding.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loadUnitsForBuilding.fulfilled, (state, action) => {
        state.isLoading = false;
        const { buildingId, units } = action.payload;
        state.byBuildingId[buildingId] = units;
        if (!state.selectedUnitId && units.length > 0) {
          state.selectedUnitId = units[0].id;
        }
      })
      .addCase(loadUnitsForBuilding.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? "Failed to load units";
      });
  },
});

export const {
  selectUnit,
  upsertUnit,
  deleteUnitById,
  toggleUnitHiddenFlag,
  setUnitRentValue,
  setUnitImagesList,
  clearUnitState,
} = unitSlice.actions;
export default unitSlice.reducer;
