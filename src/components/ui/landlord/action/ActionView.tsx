// components/ui/landlord/action/ActionView.tsx
import { LeaseRequestApplicantData } from "@/components/roles/landlord/LandlordLeaseApplicationDetailsScreen";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import ApproveLeaseConfirmationModal from "../units/ApproveLeaseConfirmationModal";
import RejectLeaseConfirmationModal, {
  AnyRejectionReason,
} from "../units/RejectLeaseConfirmationModal";
import { ActionField, GenericActionCard } from "./GenericActionCard";

export interface LeaseActionSummary {
  id: string;
  tenantName: string;
  status: string;
  startDate: string;
  endDate: string;
  buildingName: string;
  unitName: string;
}

export interface TenancyActionSummary {
  id: string;
  tenantName: string;
  role: string;
  buildingName: string;
  unitName: string;
  startDate: string;
  endDate: string;
}

interface LandlordActionViewProps {
  leases?: LeaseRequestApplicantData[];
  onOpenLeaseDetails?: (lease: LeaseActionSummary) => void;
  onOpenTenancyDetails?: (tenancy: TenancyActionSummary) => void;
  onRejectLease?: (
    lease: LeaseActionSummary,
    reasons: AnyRejectionReason[],
  ) => void;
  onApproveLease?: (lease: LeaseActionSummary) => void;
  onRejectTenancy?: (
    tenancy: TenancyActionSummary,
    reasons: AnyRejectionReason[],
  ) => void;
  onApproveTenancy?: (tenancy: TenancyActionSummary) => void;
}

interface ActiveActionTarget {
  id: string;
  applicantName: string;
  entityType: "lease" | "tenancy";
}

function getStatusColor(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized === "active") return "#4CD964";
  if (normalized === "rejected" || normalized === "terminated")
    return "#F87171";
  return "#F39C12";
}

export function LandlordActionView({
  leases = [],
  onOpenLeaseDetails,
  onOpenTenancyDetails,
  onRejectLease,
  onApproveLease,
  onRejectTenancy,
  onApproveTenancy,
}: LandlordActionViewProps) {
  const [rejectTarget, setRejectTarget] = useState<ActiveActionTarget | null>(
    null,
  );
  const [approveTarget, setApproveTarget] = useState<ActiveActionTarget | null>(
    null,
  );

  const leaseItems: LeaseActionSummary[] = leases
    .filter((item) => item.entityType === "lease")
    .map((item) => ({
      id: item.id,
      tenantName: item.applicantName,
      status: item.leaseStatus,
      startDate: item.leaseStartDate,
      endDate: item.leaseEndDate,
      buildingName: item.buildingName,
      unitName: item.unitName,
    }));

  const tenancyItems: TenancyActionSummary[] = leases
    .filter((item) => item.entityType === "tenancy")
    .map((item) => ({
      id: item.id,
      tenantName: item.applicantName,
      role: item.role,
      buildingName: item.buildingName,
      unitName: item.unitName,
      startDate: item.leaseStartDate,
      endDate: item.leaseEndDate,
    }));

  const handleConfirmReject = (reasons: AnyRejectionReason[]) => {
    if (!rejectTarget) return;

    if (rejectTarget.entityType === "lease") {
      const targetLease = leaseItems.find(
        (item) => item.id === rejectTarget.id,
      );
      if (targetLease) {
        onRejectLease?.({ ...targetLease, status: "Rejected" }, reasons);
      }
    } else {
      const targetTenancy = tenancyItems.find(
        (item) => item.id === rejectTarget.id,
      );
      if (targetTenancy) {
        onRejectTenancy?.(targetTenancy, reasons);
      }
    }

    setRejectTarget(null);
  };

  const handleConfirmApprove = () => {
    if (!approveTarget) return;

    if (approveTarget.entityType === "lease") {
      const targetLease = leaseItems.find(
        (item) => item.id === approveTarget.id,
      );
      if (targetLease) {
        onApproveLease?.({ ...targetLease, status: "Active" });
      }
    } else {
      const targetTenancy = tenancyItems.find(
        (item) => item.id === approveTarget.id,
      );
      if (targetTenancy) {
        onApproveTenancy?.(targetTenancy);
      }
    }

    setApproveTarget(null);
  };

  const hasAnyActions = leaseItems.length > 0 || tenancyItems.length > 0;

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!hasAnyActions && (
          <View style={styles.emptyStateBox}>
            <Text style={styles.emptyTitle}>No Pending Actions</Text>
            <Text style={styles.emptySubtitle}>
              Lease applications and tenancy requests for this building will
              appear here.
            </Text>
          </View>
        )}

        {leaseItems.map((leaseData) => {
          const leaseFields: ActionField[] = [
            {
              label: "Lease Status",
              value: leaseData.status,
              icon: "home-outline",
              valueColor: getStatusColor(leaseData.status),
            },
            {
              label: "Start Date",
              value: leaseData.startDate || "Not set",
              icon: "calendar-outline",
            },
            {
              label: "End Date",
              value: leaseData.endDate || "Not set",
              icon: "calendar-sharp",
            },
            {
              label: "Building",
              value: leaseData.buildingName,
              icon: "business-outline",
            },
            {
              label: "Unit",
              value: leaseData.unitName,
              icon: "cube-outline",
            },
            {
              label: "Tenant",
              value: leaseData.tenantName,
              icon: "person-add-outline",
            },
          ];

          return (
            <GenericActionCard
              key={leaseData.id}
              title="Leases"
              fields={leaseFields}
              processLabel="Process Lease"
              onReject={() =>
                setRejectTarget({
                  id: leaseData.id,
                  applicantName: leaseData.tenantName,
                  entityType: "lease",
                })
              }
              onApprove={() =>
                setApproveTarget({
                  id: leaseData.id,
                  applicantName: leaseData.tenantName,
                  entityType: "lease",
                })
              }
              onDetails={() => onOpenLeaseDetails?.(leaseData)}
            />
          );
        })}

        {tenancyItems.map((tenancyData) => {
          const tenancyFields: ActionField[] = [
            {
              label: "Tenant Name",
              value: tenancyData.tenantName,
              icon: "business",
              isMaterialIcon: true,
            },
            {
              label: "Tenant Role",
              value: tenancyData.role,
              icon: "id-card-outline",
            },
            {
              label: "Building Name",
              value: tenancyData.buildingName,
              icon: "business-outline",
            },
            {
              label: "Unit Name",
              value: tenancyData.unitName,
              icon: "cube-outline",
            },
            {
              label: "Start Date",
              value: tenancyData.startDate || "Not set",
              icon: "calendar-outline",
            },
            {
              label: "End Date",
              value: tenancyData.endDate || "Not set",
              icon: "calendar-sharp",
            },
          ];

          return (
            <GenericActionCard
              key={tenancyData.id}
              title="Tenancy"
              fields={tenancyFields}
              processLabel="Process Tenancy"
              onReject={() =>
                setRejectTarget({
                  id: tenancyData.id,
                  applicantName: tenancyData.tenantName,
                  entityType: "tenancy",
                })
              }
              onApprove={() =>
                setApproveTarget({
                  id: tenancyData.id,
                  applicantName: tenancyData.tenantName,
                  entityType: "tenancy",
                })
              }
              onDetails={() => onOpenTenancyDetails?.(tenancyData)}
            />
          );
        })}
      </ScrollView>

      <RejectLeaseConfirmationModal
        visible={rejectTarget !== null}
        applicantName={rejectTarget?.applicantName || ""}
        entityType={rejectTarget?.entityType || "lease"}
        onCancel={() => setRejectTarget(null)}
        onConfirmReject={handleConfirmReject}
      />

      <ApproveLeaseConfirmationModal
        visible={approveTarget !== null}
        entityType={approveTarget?.entityType || "lease"}
        onCancel={() => setApproveTarget(null)}
        onConfirmApprove={handleConfirmApprove}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, marginTop: 4 },
  scrollContent: { paddingBottom: 40 },
  emptyStateBox: {
    marginTop: 24,
    padding: 24,
    borderRadius: 12,
    backgroundColor: "#1A2232",
    borderWidth: 1,
    borderColor: "#242F42",
    alignItems: "center",
  },
  emptyTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  emptySubtitle: {
    color: "#9EA5B1",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
});
