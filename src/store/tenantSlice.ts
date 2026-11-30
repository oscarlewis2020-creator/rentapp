import type { LeaseRequestApplicantData } from "@/components/roles/landlord/LandlordLeaseApplicationDetailsScreen";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface TenantRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  secondaryPhone?: string;
  photoIdUrl?: string | null;
  buildingId: string;
  unitId?: string;
}

interface TenantState {
  tenants: TenantRecord[];
  applications: LeaseRequestApplicantData[];
  selectedApplication: LeaseRequestApplicantData | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: TenantState = {
  tenants: [],
  applications: [],
  selectedApplication: null,
  isLoading: false,
  error: null,
};

export const submitLeaseApplicationThunk = createAsyncThunk(
  "tenant/submitLeaseApplication",
  async (app: LeaseRequestApplicantData) => {
    return app;
  },
);

const tenantSlice = createSlice({
  name: "tenant",
  initialState,
  reducers: {
    setTenants: (state, action: PayloadAction<TenantRecord[]>) => {
      state.tenants = action.payload;
    },
    upsertTenant: (state, action: PayloadAction<TenantRecord>) => {
      const exists = state.tenants.some((t) => t.id === action.payload.id);
      state.tenants = exists
        ? state.tenants.map((t) =>
            t.id === action.payload.id ? action.payload : t,
          )
        : [...state.tenants, action.payload];
    },
    setSelectedApplication: (
      state,
      action: PayloadAction<LeaseRequestApplicantData | null>,
    ) => {
      state.selectedApplication = action.payload;
    },
    updateApplicationStatus: (
      state,
      action: PayloadAction<{ id: string; status: string }>,
    ) => {
      state.applications = state.applications.map((item) =>
        item.id === action.id ? { ...item, leaseStatus: action.status } : item,
      );
      if (state.selectedApplication?.id === action.id) {
        state.selectedApplication = {
          ...state.selectedApplication,
          leaseStatus: action.status,
        };
      }
    },
    clearTenantState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitLeaseApplicationThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(submitLeaseApplicationThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.applications.unshift(action.payload);
      })
      .addCase(submitLeaseApplicationThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error =
          action.error.message ?? "Failed to submit lease application";
      });
  },
});

export const {
  setTenants,
  upsertTenant,
  setSelectedApplication,
  updateApplicationStatus,
  clearTenantState,
} = tenantSlice.actions;
export default tenantSlice.reducer;
