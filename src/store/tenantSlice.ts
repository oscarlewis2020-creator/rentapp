// store/tenantSlice.ts
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { LeaseRequestApplicantData } from "../components/roles/landlord/LandlordLeaseApplicationDetailsScreen";
import { supabase } from "../db/supabase";
import { getSignedMediaUrl } from "../utils/media/getSignedMediaUrl";
import { uploadMedia } from "../utils/media/uploadMedia";
import { logOutUser } from "./authSlice";

export interface LeaseApplicationWithMedia extends LeaseRequestApplicantData {
  /** Raw storage object path inside the private `tenant-ids` bucket */
  photoIdPath?: string | null;
  /** Time-limited signed URL resolved via `getSignedMediaUrl` */
  photoIdUrl?: string | null;
}

interface TenantState {
  leases: LeaseApplicationWithMedia[];
  selectedApplication: LeaseApplicationWithMedia | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: TenantState = {
  leases: [],
  selectedApplication: null,
  isLoading: false,
  error: null,
};

function mapRowToLeaseApplication(
  row: any,
  signedPhotoUrl: string | null = null,
): LeaseApplicationWithMedia {
  const numericRent = Number(row.monthly_rent ?? 0);
  const rawPath: string | null = row.photo_id_url ?? null;
  return {
    id: row.id,
    entityType: row.entity_type === "tenancy" ? "tenancy" : "lease",
    applicantName: row.applicant_name,
    email: row.email ?? "",
    phone: row.phone ?? "",
    secondaryPhone: row.secondary_phone ?? "",
    buildingName: row.buildings?.name ?? "",
    unitName: row.units?.name ?? "",
    monthlyRent: `KES ${numericRent.toLocaleString()}`,
    leaseStatus: row.lease_status ?? "Pending",
    role: row.role ?? "Resident Lease Holder",
    movedInDate: row.moved_in_date ?? "",
    leaseStartDate: row.lease_start_date ?? "",
    leaseEndDate: row.lease_end_date ?? "",
    dueDate: row.due_date ?? "",
    photoIdPath: rawPath,
    photoIdUrl: signedPhotoUrl,
  };
}

async function resolveRowWithSignedPhotoId(
  row: any,
): Promise<LeaseApplicationWithMedia> {
  const rawPath: string | null = row.photo_id_url ?? null;
  if (!rawPath) {
    return mapRowToLeaseApplication(row, null);
  }

  // If an old full HTTP URL was already stored, keep it; otherwise sign the storage path
  const signedUrl = /^https?:\/\//i.test(rawPath)
    ? rawPath
    : await getSignedMediaUrl("tenant-ids", rawPath, 3600);

  return mapRowToLeaseApplication(row, signedUrl);
}

export const fetchLeasesByBuilding = createAsyncThunk(
  "tenant/fetchLeasesByBuilding",
  async (buildingId: string) => {
    const { data, error } = await supabase
      .from("leases")
      .select("*, buildings(name), units(name)")
      .eq("building_id", buildingId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    const rows = data ?? [];
    return await Promise.all(rows.map(resolveRowWithSignedPhotoId));
  },
);

export const createLeaseRecord = createAsyncThunk(
  "tenant/createLeaseRecord",
  async ({
    landlordId,
    buildingId,
    unitId,
    leaseData,
  }: {
    landlordId: string;
    buildingId: string;
    unitId?: string;
    leaseData: any;
  }) => {
    // 1. Insert lease first to obtain generated lease.id
    const { data: created, error: insertError } = await supabase
      .from("leases")
      .insert({
        landlord_id: landlordId,
        building_id: buildingId,
        unit_id: unitId ?? null,
        entity_type: "lease",
        applicant_name:
          leaseData.applicantName || leaseData.fullName || "Tenant",
        email: leaseData.email ?? "",
        phone: leaseData.phone ?? "",
        secondary_phone: leaseData.secondaryPhone ?? "",
        photo_id_url: null,
        monthly_rent: Number(leaseData.monthlyRent) || 0,
        lease_status: "Pending",
        lease_start_date: leaseData.leaseStartDate ?? null,
        lease_end_date: leaseData.leaseEndDate ?? null,
        due_date: leaseData.dueDate ?? null,
      })
      .select("*, buildings(name), units(name)")
      .single();

    if (insertError) throw new Error(insertError.message);

    // 2. Upload ID under tenant-ids/{landlordId}/{buildingId}/{leaseId}/{filename}
    if (leaseData.photoIdUri) {
      try {
        const uploadResult = await uploadMedia({
          bucket: "tenant-ids",
          uri: leaseData.photoIdUri,
          folderPath: `${landlordId}/${buildingId}/${created.id}`,
        });

        const { data: updated, error: updateError } = await supabase
          .from("leases")
          .update({
            photo_id_url: uploadResult.path,
            updated_at: new Date().toISOString(),
          })
          .eq("id", created.id)
          .select("*, buildings(name), units(name)")
          .single();

        if (updateError) throw new Error(updateError.message);
        return await resolveRowWithSignedPhotoId(updated);
      } catch (uploadErr) {
        // Roll back orphan lease row if private ID upload fails
        await supabase.from("leases").delete().eq("id", created.id);
        throw uploadErr;
      }
    }

    return await resolveRowWithSignedPhotoId(created);
  },
);

export const updateLeasePhotoIdRecord = createAsyncThunk(
  "tenant/updateLeasePhotoIdRecord",
  async ({
    landlordId,
    buildingId,
    leaseId,
    photoIdUri,
  }: {
    landlordId: string;
    buildingId: string;
    leaseId: string;
    photoIdUri: string;
  }) => {
    const uploadResult = await uploadMedia({
      bucket: "tenant-ids",
      uri: photoIdUri,
      folderPath: `${landlordId}/${buildingId}/${leaseId}`,
    });

    const { data, error } = await supabase
      .from("leases")
      .update({
        photo_id_url: uploadResult.path,
        updated_at: new Date().toISOString(),
      })
      .eq("id", leaseId)
      .select("*, buildings(name), units(name)")
      .single();

    if (error) throw new Error(error.message);
    return await resolveRowWithSignedPhotoId(data);
  },
);

export const updateLeaseStatusRecord = createAsyncThunk(
  "tenant/updateLeaseStatusRecord",
  async ({
    leaseId,
    status,
  }: {
    leaseId: string;
    status: "Active" | "Rejected" | "Terminated";
  }) => {
    const { data, error } = await supabase
      .from("leases")
      .update({
        lease_status: status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", leaseId)
      .select("*, buildings(name), units(name)")
      .single();

    if (error) throw new Error(error.message);
    return await resolveRowWithSignedPhotoId(data);
  },
);

const tenantSlice = createSlice({
  name: "tenant",
  initialState,
  reducers: {
    setSelectedApplication: (
      state,
      action: PayloadAction<LeaseApplicationWithMedia | null>,
    ) => {
      state.selectedApplication = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLeasesByBuilding.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchLeasesByBuilding.fulfilled, (state, action) => {
        state.isLoading = false;
        state.leases = action.payload;
      })
      .addCase(fetchLeasesByBuilding.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? "Failed to load leases";
      })
      .addCase(createLeaseRecord.fulfilled, (state, action) => {
        state.leases.unshift(action.payload);
      })
      .addCase(updateLeasePhotoIdRecord.fulfilled, (state, action) => {
        state.leases = state.leases.map((l) =>
          l.id === action.payload.id ? action.payload : l,
        );
        if (state.selectedApplication?.id === action.payload.id) {
          state.selectedApplication = action.payload;
        }
      })
      .addCase(updateLeaseStatusRecord.fulfilled, (state, action) => {
        state.leases = state.leases.map((l) =>
          l.id === action.payload.id ? action.payload : l,
        );
        if (state.selectedApplication?.id === action.payload.id) {
          state.selectedApplication = action.payload;
        }
      })
      .addCase(logOutUser.fulfilled, () => initialState);
  },
});

export const { setSelectedApplication } = tenantSlice.actions;
export default tenantSlice.reducer;
