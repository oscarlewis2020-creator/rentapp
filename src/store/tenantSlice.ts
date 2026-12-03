// store/tenantSlice.ts
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { LeaseRequestApplicantData } from "../components/roles/landlord/LandlordLeaseApplicationDetailsScreen";
import { supabase } from "../db/supabase";
import { uploadSingleMediaUri } from "../utils/media/uploadMedia";
import { logOutUser } from "./authSlice";

interface TenantState {
  leases: LeaseRequestApplicantData[];
  selectedApplication: LeaseRequestApplicantData | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: TenantState = {
  leases: [],
  selectedApplication: null,
  isLoading: false,
  error: null,
};

function mapRowToLeaseApplication(row: any): LeaseRequestApplicantData {
  const numericRent = Number(row.monthly_rent ?? 0);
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
  };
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
    return (data ?? []).map(mapRowToLeaseApplication);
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
    let uploadedPhotoIdUrl: string | null = null;
    if (leaseData.photoIdUri) {
      uploadedPhotoIdUrl = await uploadSingleMediaUri(
        leaseData.photoIdUri,
        "tenant-ids",
        `${landlordId}/${buildingId}`,
      );
    }

    const { data, error } = await supabase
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
        photo_id_url: uploadedPhotoIdUrl,
        monthly_rent: Number(leaseData.monthlyRent) || 0,
        lease_status: "Pending",
        lease_start_date: leaseData.leaseStartDate ?? null,
        lease_end_date: leaseData.leaseEndDate ?? null,
        due_date: leaseData.dueDate ?? null,
      })
      .select("*, buildings(name), units(name)")
      .single();

    if (error) throw new Error(error.message);
    return mapRowToLeaseApplication(data);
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
    return mapRowToLeaseApplication(data);
  },
);

const tenantSlice = createSlice({
  name: "tenant",
  initialState,
  reducers: {
    setSelectedApplication: (
      state,
      action: PayloadAction<LeaseRequestApplicantData | null>,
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
