import type { UnitItem } from "@/components/ui/landlord/units/UnitCard";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { supabase } from "../db/supabase";
import { uploadMultipleMedia } from "../utils/media/uploadMedia";
import { uploadMediaAndGetReference } from "../utils/media/uploadMedia";
import { logOutUser } from "./authSlice";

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

function mapRowToUnitItem(row: any): UnitItem {
  const numericRent = Number(row.rent_amount ?? 0);
  return {
    id: row.id,
    name: row.name,
    rent: `KES ${numericRent.toLocaleString()}`,
    type: row.unit_type ?? "Bedsitter",
    bedrooms: Number(row.bedrooms ?? 0),
    bathrooms: Number(row.bathrooms ?? 1),
    availableDate: row.available_date ?? undefined,
    amenities: row.amenities ?? [],
    images: row.image_urls ?? [],
    isHidden: Boolean(row.is_hidden),
    status: row.status === "occupied" ? "occupied" : "vacant",
  };
}

async function uploadUnitImages(
  uris: string[],
  folderPath: string,
): Promise<string[]> {
  if (!uris || uris.length === 0) return [];
  return Promise.all(
    uris.map((uri) =>
      uploadMediaAndGetReference({
        bucket: "unit-images",
        uri,
        folderPath,
      }),
    ),
  );
}

export const fetchUnitsByBuilding = createAsyncThunk(
  "unit/fetchUnitsByBuilding",
  async (buildingId: string) => {
    const { data, error } = await supabase
      .from("units")
      .select("*")
      .eq("building_id", buildingId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return {
      buildingId,
      units: (data ?? []).map(mapRowToUnitItem),
    };
  },
);

export const createUnitRecord = createAsyncThunk(
  "unit/createUnitRecord",
  async ({
    buildingId,
    landlordId,
    unitData,
  }: {
    buildingId: string;
    landlordId: string;
    unitData: any;
  }) => {
    const uploadedImages = await uploadUnitImages(
      unitData.images ?? [],
      `${landlordId}/${buildingId}`,
    );

    const { data, error } = await supabase
      .from("units")
      .insert({
        building_id: buildingId,
        landlord_id: landlordId,
        name: unitData.unitLabel || "Room 1",
        unit_type: unitData.unitType || "Bedsitter",
        rent_amount: Number(unitData.rentAmount) || 0,
        bedrooms: Number(unitData.bedrooms) || 0,
        bathrooms: Number(unitData.bathrooms) || 1,
        available_date: unitData.availableDate ?? null,
        amenities: unitData.amenities ?? [],
        image_urls: uploadedImages,
        is_hidden: false,
        status: "vacant",
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return { buildingId, unit: mapRowToUnitItem(data) };
  },
);

export const updateUnitRecord = createAsyncThunk(
  "unit/updateUnitRecord",
  async ({
    buildingId,
    unitId,
    patch,
  }: {
    buildingId: string;
    unitId: string;
    patch: Record<string, any>;
  }) => {
    const { data, error } = await supabase
      .from("units")
      .update({
        ...patch,
        updated_at: new Date().toISOString(),
      })
      .eq("id", unitId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return { buildingId, unit: mapRowToUnitItem(data) };
  },
);

export const updateUnitImagesRecord = createAsyncThunk(
  "unit/updateUnitImagesRecord",
  async ({
    landlordId,
    buildingId,
    unitId,
    images,
  }: {
    landlordId: string;
    buildingId: string;
    unitId: string;
    images: string[];
  }) => {
    const uploadedUrls = await uploadUnitImages(
      images,
      `${landlordId}/${buildingId}/${unitId}`,
    );

    const { data, error } = await supabase
      .from("units")
      .update({
        image_urls: uploadedUrls,
        updated_at: new Date().toISOString(),
      })
      .eq("id", unitId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return { buildingId, unit: mapRowToUnitItem(data) };
  },
);

export const deleteUnitRecord = createAsyncThunk(
  "unit/deleteUnitRecord",
  async ({ buildingId, unitId }: { buildingId: string; unitId: string }) => {
    const { error } = await supabase.from("units").delete().eq("id", unitId);
    if (error) throw new Error(error.message);
    return { buildingId, unitId };
  },
);

const unitSlice = createSlice({
  name: "unit",
  initialState,
  reducers: {
    selectUnit: (state, action: PayloadAction<string | null>) => {
      state.selectedUnitId = action.payload;
    },
  },

  extraReducers: (builder) => {
    builder
      .addCase(fetchUnitsByBuilding.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchUnitsByBuilding.fulfilled, (state, action) => {
        state.isLoading = false;
        const { buildingId, units } = action.payload;
        state.byBuildingId[buildingId] = units;
        if (!state.selectedUnitId && units.length > 0) {
          state.selectedUnitId = units[0].id;
        }
      })
      .addCase(fetchUnitsByBuilding.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? "Failed to load units";
      })
      .addCase(createUnitRecord.fulfilled, (state, action) => {
        const { buildingId, unit } = action.payload;
        const list = state.byBuildingId[buildingId] ?? [];
        state.byBuildingId[buildingId] = [...list, unit];
      })
      .addCase(updateUnitRecord.fulfilled, (state, action) => {
        const { buildingId, unit } = action.payload;
        const list = state.byBuildingId[buildingId] ?? [];
        state.byBuildingId[buildingId] = list.map((u) =>
          u.id === unit.id ? unit : u,
        );
      })
      .addCase(updateUnitImagesRecord.fulfilled, (state, action) => {
        const { buildingId, unit } = action.payload;
        const list = state.byBuildingId[buildingId] ?? [];
        state.byBuildingId[buildingId] = list.map((u) =>
          u.id === unit.id ? unit : u,
        );
      })
      .addCase(deleteUnitRecord.fulfilled, (state, action) => {
        const { buildingId, unitId } = action.payload;
        const list = state.byBuildingId[buildingId] ?? [];
        state.byBuildingId[buildingId] = list.filter((u) => u.id !== unitId);
        if (state.selectedUnitId === unitId) {
          state.selectedUnitId = null;
        }
      })
      .addCase(logOutUser.fulfilled, () => initialState);
  },
});

export const { selectUnit } = unitSlice.actions;
export default unitSlice.reducer;
