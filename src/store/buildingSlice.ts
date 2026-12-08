import type { BuildingFormValues } from "@/components/roles/landlord/LandlordBuildingFormScreen";
import type { BuildingItem } from "@/components/ui/landlord/units/BuildingPickerModal";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";

import { supabase } from "@/db/supabase";
import { uploadMultipleMedia } from "../utils/media/uploadMedia";
import { uploadMediaAndGetReference } from "../utils/media/uploadMedia";
import { logOutUser } from "./authSlice";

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

function mapRowToBuildingRecord(row: any): BuildingRecord {
  return {
    id: row.id,
    name: row.name,
    buildingName: row.name,
    buildingType: row.building_type ?? "residential",
    email: row.email ?? "",
    phoneNumber: row.phone_number ?? "",
    address: row.address ?? "",
    localArea: row.local_area ?? "",
    referralCode: row.referral_code ?? "",
    currency: row.currency ?? "KES, Kenya",
    selectedAmenities: row.selected_amenities ?? [],
    mandatoryPhotoId: Boolean(row.mandatory_photo_id),
    imageUris: row.image_urls ?? [],
  };
}

async function uploadBuildingImages(
  uris: string[],
  folderPath: string,
): Promise<string[]> {
  if (!uris || uris.length === 0) return [];
  return Promise.all(
    uris.map((uri) =>
      uploadMediaAndGetReference({
        bucket: "building-images",
        uri,
        folderPath,
      }),
    ),
  );
}

export const fetchBuildings = createAsyncThunk(
  "building/fetchBuildings",
  async (landlordId: string) => {
    const { data, error } = await supabase
      .from("buildings")
      .select("*")
      .eq("landlord_id", landlordId)
      .order("created_at", { ascending: true });

    if (error) throw new Error(error.message);
    return (data ?? []).map(mapRowToBuildingRecord);
  },
);

export const createBuildingRecord = createAsyncThunk(
  "building/createBuildingRecord",
  async ({
    landlordId,
    values,
  }: {
    landlordId: string;
    values: BuildingFormValues;
  }) => {
    const uploadedImageUrls = uploadBuildingImages(
      values.imageUris ?? [],
      landlordId,
    );

    const { data, error } = await supabase
      .from("buildings")
      .insert({
        landlord_id: landlordId,
        name: values.buildingName,
        building_type: values.buildingType,
        email: values.email,
        phone_number: values.phoneNumber,
        address: values.address,
        local_area: values.localArea,
        referral_code: values.referralCode,
        currency: values.currency,
        selected_amenities: values.selectedAmenities,
        mandatory_photo_id: values.mandatoryPhotoId,
        image_urls: uploadedImageUrls,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return mapRowToBuildingRecord(data);
  },
);

export const updateBuildingRecord = createAsyncThunk(
  "building/updateBuildingRecord",
  async ({
    landlordId,
    buildingId,
    values,
  }: {
    landlordId: string;
    buildingId: string;
    values: BuildingFormValues;
  }) => {
    const uploadedImageUrls = await uploadBuildingImages(
      values.imageUris ?? [],
      `${landlordId}/${buildingId}`,
    );

    const { data, error } = await supabase
      .from("buildings")
      .update({
        name: values.buildingName,
        building_type: values.buildingType,
        email: values.email,
        phone_number: values.phoneNumber,
        address: values.address,
        local_area: values.localArea,
        referral_code: values.referralCode,
        currency: values.currency,
        selected_amenities: values.selectedAmenities,
        mandatory_photo_id: values.mandatoryPhotoId,
        image_urls: uploadedImageUrls,
        updated_at: new Date().toISOString(),
      })
      .eq("id", buildingId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return mapRowToBuildingRecord(data);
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
