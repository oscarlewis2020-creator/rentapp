// components/roles/landlord/LandlordHome.tsx
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { FlatList, Platform, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Reusable Core layout UI Components
import {
  BuildingItem,
  BuildingPickerModal,
} from "../../ui/landlord/units/BuildingPickerModal";
import { BuildingSelector } from "../../ui/landlord/units/BuildingSelector";
import { ControlActionBar } from "../../ui/landlord/units/ControlActionBar";
import { SegmentTabs, TabOption } from "../../ui/landlord/units/SegmentTabs";
import { UnitCard, UnitItem } from "../../ui/landlord/units/UnitCard";

import DeleteUnitModal from "@/components/ui/landlord/units/DeleteUnitModal";
import LandlordFabOverlay from "@/components/ui/landlord/units/LandlordFabOverlay";
import SelectLeaseUnitModal from "@/components/ui/landlord/units/SelectLeaseUnitModal";
import UnitsFilterModal from "@/components/ui/landlord/units/UnitsFilterModal";
import UnitsSortModal, {
  SortOrderType,
} from "@/components/ui/landlord/units/UnitsSortModal";
import type { BuildingFormValues } from "./LandlordBuildingFormScreen";

// 💡 Sub-view Screen Imports
import { LandlordApplyForLeaseScreen } from "@/components/roles/landlord/LandlordApplyForLeaseScreen";
import { useGlobalNavigation } from "@/context/NavigationContext";
import {
  LandlordActionView,
  LeaseActionSummary,
  TenancyActionSummary,
} from "../../ui/landlord/action/ActionView";
import { LandlordExtraView } from "../../ui/landlord/extra/ExtraView";
import { LandlordAddBuildingScreen } from "./LandlordAddBuildingScreen";
import { LandlordAddUnitScreen } from "./LandlordAddUnitScreen";
import { LandlordAnalytics } from "./LandlordAnalytics";
import { LandlordBuildingDetails } from "./LandlordBuildingDetails";
import { LandlordBuildingSettings } from "./LandlordBuildingSettings";
import { LandlordBuildingTenants } from "./LandlordBuildingTenants";
import { LandlordBulkSms } from "./LandlordBulkSms";
import { LandlordInventory } from "./LandlordInventory";
import { LandlordLeaseApplicationDetailsScreen } from "./LandlordLeaseApplicationDetailsScreen";
import { LandlordPermissions } from "./LandlordPermissions";
import { LandlordPurchaseTokensScreen } from "./LandlordPurchaseTokens";
import { LandlordSearchTenantScreen } from "./LandlordSearchTenantScreen";
import { LandlordSmsDetails } from "./LandlordSmsDetailsScreen";
import { LandlordStatementVerification } from "./LandlordStatementVerification";
import { LandlordUnitDetailsScreen } from "./LandlordUnitDetailsScreen";
import { LandlordUnitPerformanceScreen } from "./LandlordUnitPerfomanceScreen";
import { LandlordWalletDetails } from "./LandlordWalletDetails";
import { LandlordWallets } from "./LandlordWallets";

// slices and thunks imports
import { useAppDispatch, useAppSelector } from "@/hooks";
import {
  createBuildingRecord,
  fetchBuildings,
  selectBuilding,
  updateBuildingRecord,
} from "@/store/buildingSlice";
import { fetchLandlordProfile } from "@/store/landlordSlice";
import {
  createLeaseRecord,
  fetchLeasesByBuilding,
  setSelectedApplication,
  updateLeaseStatusRecord,
} from "@/store/tenantSlice";
import {
  createUnitRecord,
  deleteUnitRecord,
  fetchUnitsByBuilding,
  selectUnit,
  updateUnitImagesRecord,
  updateUnitRecord,
} from "@/store/unitSlice";

// const MOCK_BUILDINGS: BuildingItem[] = [
//   { id: "b1", name: "Test 1" },
//   { id: "b2", name: "Demo Building" },
// ];

type MockBuilding = BuildingItem & BuildingFormValues;

const MOCK_BUILDINGS: MockBuilding[] = [
  {
    id: "b1",
    name: "Test 1",
    buildingName: "Test 1",
    buildingType: "residential",
    email: "test1@example.com",
    phoneNumber: "796758021",
    address: "Moi University, Eldoret, Kenya",
    localArea: "Kesses",
    referralCode: "TEST001",
    currency: "KES, Kenya",
    selectedAmenities: ["High-speed internet access"],
    mandatoryPhotoId: false,
    imageUris: [],
  },
  {
    id: "b2",
    name: "Demo Building",
    buildingName: "Demo Building",
    buildingType: "commercial",
    email: "demo@example.com",
    phoneNumber: "712345678",
    address: "Eldoret, Kenya",
    localArea: "Town Centre",
    referralCode: "DEMO002",
    currency: "KES, Kenya",
    selectedAmenities: ["Parking", "CCTV surveillance"],
    mandatoryPhotoId: true,
    imageUris: [],
  },
];

const MOCK_UNITS: UnitItem[] = [
  {
    id: "1",
    name: "Room1",
    rent: "KES 5,000",
    type: "Bedsitter",
    bedrooms: 0,
    status: "vacant",
  },
  {
    id: "2",
    name: "Room2",
    rent: "KES 5,000",
    type: "Bedsitter",
    bedrooms: 0,
    status: "vacant",
  },
  {
    id: "3",
    name: "Room3",
    rent: "KES 5,000",
    type: "Bedsitter",
    bedrooms: 0,
    status: "vacant",
  },
];

export function LandlordHome() {
  const {
    currentSubDashboard,
    navigateToSubDashboard,
    navigateBack,
    updateBuildingName,
    updateUnitName,
    updateApplicantName,
  } = useGlobalNavigation();

  const dispatch = useAppDispatch();
  const landlordId = useAppSelector(
    (state) => state.auth.user?.id ?? "dev_landlord",
  );
  const buildings = useAppSelector((state) => state.building.items);
  const selectedBuildingId = useAppSelector(
    (state) => state.building.selectedBuildingId,
  );
  const unitsByBuildingId = useAppSelector((state) => state.unit.byBuildingId);
  const selectedUnitId = useAppSelector((state) => state.unit.selectedUnitId);
  const selectedLeaseApplication = useAppSelector(
    (state) => state.tenant.selectedApplication,
  );

  const selectedBuilding =
    buildings.find((b) => b.id === selectedBuildingId) ?? buildings[0] ?? null;

  const units = selectedBuilding
    ? (unitsByBuildingId[selectedBuilding.id] ?? [])
    : [];

  const leases = useAppSelector((state) => state.tenant.leases);

  // 1. Load landlord profile & buildings on mount / user switch
  useEffect(() => {
    if (!landlordId) return;
    dispatch(fetchLandlordProfile(landlordId));
    dispatch(fetchBuildings(landlordId));
  }, [dispatch, landlordId]);

  // 2. Load units & leases whenever selectedBuilding changes
  useEffect(() => {
    if (!selectedBuilding?.id) return;
    dispatch(fetchUnitsByBuilding(selectedBuilding.id));
    dispatch(fetchLeasesByBuilding(selectedBuilding.id));
  }, [dispatch, selectedBuilding?.id]);

  // const [buildings, setBuildings] = useState<MockBuilding[]>(MOCK_BUILDINGS);

  // const [selectedBuilding, setSelectedBuilding] = useState<MockBuilding>(
  //   MOCK_BUILDINGS[0],
  // );

  // const [units, setUnits] = useState<UnitItem[]>(MOCK_UNITS);
  const [unitToDelete, setUnitToDelete] = useState<UnitItem | null>(null);

  // const [selectedUnitId, setSelectedUnitId] = useState<string>(
  //   MOCK_UNITS[0].id,
  // );

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState("units");
  const [focusedSmsRow, setFocusedSmsRow] = useState({
    title: "",
    bodyText: "",
    isEnabled: false,
  });

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrderType>("asc");

  const [isLeaseModalVisible, setIsLeaseModalVisible] = useState(false);
  const [leaseSelectedUnit, setLeaseSelectedUnit] = useState("Room1");

  const [leaseModalBuildingId, setLeaseModalBuildingId] = useState(
    selectedBuilding?.id ?? "",
  );
  const [leaseModalUnitId, setLeaseModalUnitId] = useState("1"); // Default unit ID

  const [editingUnit, setEditingUnit] = useState<any | null>(null);

  // const [selectedLeaseApplication, setSelectedLeaseApplication] =
  //   useState<LeaseRequestApplicantData | null>(null);

  const handleOpenLeaseDetails = (lease: LeaseActionSummary) => {
    const fullRecord = leases.find((item) => item.id === lease.id);

    dispatch(
      setSelectedApplication(
        fullRecord ?? {
          id: lease.id,
          entityType: "lease",
          applicantName: lease.tenantName,
          email: "owinojumahjerome@gmail.com",
          phone: "+254742 301435",
          secondaryPhone: "+254742 301435",
          buildingName: lease.buildingName,
          unitName: lease.unitName,
          monthlyRent: "KES 15,000.00",
          leaseStatus: lease.status,
          role: "Resident Lease Holder",
          movedInDate: lease.startDate,
          leaseStartDate: lease.startDate,
          leaseEndDate: lease.endDate,
          dueDate: "May-01-2025",
        },
      ),
    );
    updateApplicantName(lease.tenantName);
    navigateToSubDashboard("lease_application_details");
  };

  const handleOpenTenancyDetails = (tenancy: TenancyActionSummary) => {
    const fullRecord = leases.find((item) => item.id === tenancy.id);
    dispatch(
      setSelectedApplication(
        fullRecord ?? {
          id: tenancy.id,
          entityType: "tenancy",
          applicantName: tenancy.tenantName,
          email: "kamau@example.com",
          phone: "+254700 000000",
          secondaryPhone: "+254700 000000",
          buildingName: tenancy.buildingName,
          unitName: tenancy.unitName,
          monthlyRent: "KES 15,000.00",
          leaseStatus: "Terminated",
          role: tenancy.role,
          movedInDate: tenancy.startDate,
          leaseStartDate: tenancy.startDate,
          leaseEndDate: tenancy.endDate,
          dueDate: "May-01-2025",
        },
      ),
    );
    updateApplicantName(tenancy.tenantName);
    navigateToSubDashboard("lease_application_details");
  };

  const closeLeaseApplicationDetails = () => {
    dispatch(setSelectedApplication(null));
    updateApplicantName("");
    if (currentSubDashboard === "lease_application_details") {
      navigateBack();
    }
  };

  const handleSelectBuilding = (building: BuildingItem) => {
    dispatch(selectBuilding(building.id));

    setIsModalVisible(false);
  };

  const handleUpdateBuilding = async (
    buildingId: string,
    values: BuildingFormValues,
  ) => {
    await dispatch(
      updateBuildingRecord({ landlordId, buildingId, values }),
    ).unwrap();
  };

  const handleDeleteConfirmed = async () => {
    if (unitToDelete && selectedBuilding) {
      await dispatch(
        deleteUnitRecord({
          buildingId: selectedBuilding?.id ?? "",
          unitId: unitToDelete.id,
        }),
      ).unwrap();
      if (
        selectedUnitId === unitToDelete.id &&
        currentSubDashboard === "unit_details"
      ) {
        navigateToSubDashboard("base");
      }
    }
    setUnitToDelete(null);
  };

  // Dynamic tab configuration structures
  const tabOptions: TabOption[] = [
    {
      id: "units",
      label: "Units",
      icon: (
        <Ionicons
          name="business"
          size={18}
          color={activeTab === "units" ? "#FFF" : "#9EA5B1"}
        />
      ),
    },
    {
      id: "extra",
      label: "Extra",
      icon: (
        <Ionicons
          name="options-outline"
          size={18}
          color={activeTab === "extra" ? "#FFF" : "#9EA5B1"}
        />
      ),
    },
    {
      id: "action",
      label: "Action",
      icon: (
        <MaterialCommunityIcons
          name="new-box"
          size={22}
          color={activeTab === "action" ? "#FFF" : "#4CD964"}
        />
      ),
    },
  ];

  const activeUnit =
    units.find((u) => u.id === selectedUnitId) ?? units[0] ?? null;

  useEffect(() => {
    if (currentSubDashboard === "edit_unit" && !editingUnit) {
      navigateToSubDashboard("base");
    }
    if (currentSubDashboard === "unit_details" && !activeUnit) {
      navigateToSubDashboard("base");
    }
  }, [currentSubDashboard, editingUnit, activeUnit, navigateToSubDashboard]);

  useEffect(() => {
    if (currentSubDashboard === "unit_details" && activeUnit) {
      updateUnitName(activeUnit.name);
    }
  }, [currentSubDashboard, activeUnit, updateUnitName]);

  useEffect(() => {
    if (
      currentSubDashboard !== "lease_application_details" &&
      selectedLeaseApplication
    ) {
      dispatch(setSelectedApplication(null));
      updateApplicantName("");
    }
  }, [currentSubDashboard, selectedLeaseApplication, updateApplicantName]);

  // 💡 2. Keep the unified text headers synchronized globally whenever properties change
  useEffect(() => {
    if (selectedBuilding) updateBuildingName(selectedBuilding.name);
  }, [selectedBuilding, updateBuildingName]);

  // Handler for menu selections inside the Extra tab view
  const handleMenuNavigation = (menuId: string) => {
    if (menuId === "permissions") {
      navigateToSubDashboard("permissions");
    } else if (menuId === "wallets") {
      navigateToSubDashboard("wallets"); // 💡 SWITCH TO WALLETS SUB-VIEW PANEL ON TAP
    } else if (menuId === "inventory") {
      navigateToSubDashboard("inventory"); // 💡 LAUNCH THE COMPREHENSIVE INVENTORY SUB-VIEW PANEL ON CLICK
    } else if (menuId === "building_details" || menuId === "details") {
      navigateToSubDashboard("building_details"); // 💡 ROUTE DIRECTLY TO REPLICATED BUILDING VIEW DETAILS SCREEN
    } else if (menuId === "building_tenants" || menuId === "tenants") {
      navigateToSubDashboard("building_tenants"); // 💡 ROUTE TO THE BUILDING TENANTS LAYOUT
    } else if (menuId === "building_settings" || menuId === "settings") {
      navigateToSubDashboard("building_settings");
    } else if (menuId === "statement_verification" || menuId === "statement") {
      navigateToSubDashboard("statement_verification");
    } else if (menuId === "bulk_sms" || menuId === "sms") {
      navigateToSubDashboard("bulk_sms");
    } else if (menuId === "analytics" || menuId === "charts") {
      navigateToSubDashboard("analytics");
    } else {
      console.log(`Open option category: ${menuId}`);
    }
  };

  // 2. Wrap your layout return choices to catch sub-dashboard operations:
  if (currentSubDashboard === "permissions") {
    return <LandlordPermissions />;
  }

  // Check path rendering criteria:
  if (currentSubDashboard === "wallets") {
    return (
      <LandlordWallets
        onManualWalletPress={() => navigateToSubDashboard("wallet_details")}
        onCreateWalletPress={() => setIsModalVisible(true)}
      />
    );
  }

  if (currentSubDashboard === "wallet_details") {
    return (
      <LandlordWalletDetails
        onBackPress={() => navigateToSubDashboard("wallets")} // Direct return back onto wallet dashboard
        onTransactionsPress={() => console.log("Open full ledger log streams")}
        onFilterPress={() =>
          console.log("Open transaction filters options sheet")
        }
        onSortPress={() => console.log("Toggle ledger element sorting")}
      />
    );
  }

  if (currentSubDashboard === "inventory") {
    return (
      <LandlordInventory
        onAddItemPress={() =>
          console.log("Launch Add Inventory Asset Item Form component sheet")
        }
      />
    );
  }

  if (currentSubDashboard === "building_details") {
    return (
      <LandlordBuildingDetails
        building={selectedBuilding}
        onUpdateBuilding={handleUpdateBuilding}
        onFilterPress={() => console.log("Open leases filtering overlay sheet")}
        onSortPress={() => console.log("Open leases sorting matrix logs")}
      />
    );
  }

  if (currentSubDashboard === "building_tenants") {
    return (
      <LandlordBuildingTenants
        buildingName={selectedBuilding?.name ?? "No Building"}
        onBackPress={() => navigateToSubDashboard("base")}
      />
    );
  }

  if (currentSubDashboard === "building_settings") {
    return (
      <LandlordBuildingSettings
        buildingName={selectedBuilding?.name ?? "No Building"}
        onBackPress={() => navigateToSubDashboard("building_tenants")}
      />
    );
  }

  if (currentSubDashboard === "statement_verification") {
    return (
      <LandlordStatementVerification
        buildingName={selectedBuilding?.name ?? "No Building"}
        onBackPress={() => navigateToSubDashboard("base")} // Routes gracefully back to core navigation dashboard
      />
    );
  }

  if (currentSubDashboard === "bulk_sms") {
    return (
      <LandlordBulkSms
        buildingName={selectedBuilding?.name ?? "No Building"} // 💡 Passes down the dynamic building title string text
        onBackPress={() => navigateToSubDashboard("base")} // Clears sub-state to reveal the main screen grid layout
        onViewDetailsPress={(item) => {
          // 💡 3. Safely update parent state blocks here!
          setFocusedSmsRow({
            title: item.title,
            bodyText: item.expandedText,
            isEnabled: item.isEnabled,
          });
          navigateToSubDashboard("sms_details");
        }}
        onPurchaseTokensPress={() => navigateToSubDashboard("purchase_tokens")}
        onSearchTenantPress={() => navigateToSubDashboard("search_tenant")}
      />
    );
  }

  if (currentSubDashboard === "sms_details") {
    return (
      <LandlordSmsDetails
        smsDetailData={focusedSmsRow} // 💡 Binds dynamic card choices values seamlessly
        onBackPress={() => navigateToSubDashboard("bulk_sms")} // Safely cascades back out into bulk sms dashboard matrix view on click
      />
    );
  }

  if (currentSubDashboard === "purchase_tokens") {
    return (
      <LandlordPurchaseTokensScreen
        onBackPress={() => navigateToSubDashboard("bulk_sms")} // Routes user safely back into parent bulk message workspace tree panel context
      />
    );
  }

  if (currentSubDashboard === "search_tenant") {
    return (
      <LandlordSearchTenantScreen
        onBackPress={() => navigateToSubDashboard("bulk_sms")} // Closes screen back to SMS composer layout
        onSelectDone={(count, ids) => {
          console.log(
            `Selected ${count} tenant recipients. Saved tracking array:`,
            ids,
          );
          // 💡 Hook your local state variables to pass total counts straight back into your modal counters line
          navigateToSubDashboard("bulk_sms");
        }}
      />
    );
  }

  if (currentSubDashboard === "analytics") {
    return (
      <View style={{ flex: 1 }}>
        <LandlordAnalytics
          buildingName={selectedBuilding?.name ?? "No Building"}
          onBackPress={navigateBack}
          onViewUnitPerformancePress={() =>
            navigateToSubDashboard("unit_performance")
          }
          onBuildingFieldPress={() => setIsModalVisible(true)}
        />

        {/* 💡 MOUNTED HERE: Accessible when on Analytics screen */}
        <BuildingPickerModal
          visible={isModalVisible}
          buildings={MOCK_BUILDINGS || buildings} // 💡 Fixed: Pass your complete properties array pool
          selectedBuildingId={selectedBuilding.id} // 💡 Fixed: Pass your active property ID string handle
          onClose={() => setIsModalVisible(false)}
          onSelectBuilding={handleSelectBuilding}
        />
      </View>
    );
  }

  if (currentSubDashboard === "unit_performance") {
    return (
      <LandlordUnitPerformanceScreen
        buildingName={selectedBuilding?.name ?? "No Building"}
        onBackPress={navigateBack} // Shifting routes back smoothly into parent analytics workspace tree panel
      />
    );
  }

  if (currentSubDashboard === "add_building") {
    return (
      <LandlordAddBuildingScreen
        onBackPress={() => navigateToSubDashboard("base")}
        onCreateBuilding={async (values) => {
          // Connect Supabase INSERT here.
          await dispatch(createBuildingRecord({ landlordId, values })).unwrap();
          console.log("Create building:", values);
        }}
      />
    );
  }

  if (
    currentSubDashboard === "add_unit" ||
    currentSubDashboard === "edit_unit"
  ) {
    return (
      <LandlordAddUnitScreen
        buildingName={selectedBuilding?.name ?? "No Building"}
        initialUnit={editingUnit} // 💡 Passes existing unit data when editing, undefined when adding
        onBack={() => {
          setEditingUnit(null);
          navigateToSubDashboard("base");
        }}
        onSubmitUnit={async (unitData, isEditing) => {
          if (!selectedBuilding) return;
          if (isEditing && editingUnit) {
            await dispatch(
              updateUnitRecord({
                buildingId: selectedBuilding?.id ?? "",
                unitId: editingUnit.id,
                patch: {
                  name: unitData.unitLabel,
                  unit_type: unitData.unitType,
                  rent_amount: Number(unitData.rentAmount) || 0,
                  bedrooms: Number(unitData.bedrooms) || 0,
                },
              }),
            ).unwrap();
          } else {
            await dispatch(
              createUnitRecord({
                buildingId: selectedBuilding?.id ?? "",
                landlordId,
                unitData,
              }),
            ).unwrap();
          }
          setEditingUnit(null);
          navigateToSubDashboard("base");
        }}
      />
    );
  }

  if (currentSubDashboard === "apply_lease") {
    const chosenBuilding =
      buildings.find((b) => b.id === leaseModalBuildingId)?.name ||
      selectedBuilding?.name;
    const chosenUnit =
      (unitsByBuildingId[leaseModalBuildingId] ?? []).find(
        (u) => u.id === leaseModalUnitId,
      )?.name || "Room1";
    // MOCK_UNITS.find((u) => u.id === leaseModalUnitId)?.name || "Room1";

    return (
      <LandlordApplyForLeaseScreen
        selectedBuilding={chosenBuilding}
        selectedUnit={chosenUnit}
        onBack={() => navigateToSubDashboard("base")}
        onSubmitLease={async (leaseData) => {
          await dispatch(
            createLeaseRecord({
              landlordId,
              buildingId: leaseModalBuildingId,
              unitId: leaseModalUnitId || undefined,
              leaseData,
            }),
          ).unwrap();
          console.log("Lease application submitted successfully:", leaseData);
          navigateToSubDashboard("base");
        }}
      />
    );
  }

  const isUnitOrLeasePaymentView =
    currentSubDashboard === "unit_details" ||
    currentSubDashboard === "mpesa_payment" ||
    currentSubDashboard === "payment_details" ||
    currentSubDashboard === "upload_receipt_payment" ||
    currentSubDashboard === "cash_payment_details";

  if (isUnitOrLeasePaymentView && activeUnit) {
    return (
      <LandlordUnitDetailsScreen
        unit={activeUnit}
        onBack={() => navigateToSubDashboard("base")}
        onEditUnit={(target) => {
          setEditingUnit({
            id: target.id,
            unitLabel: target.name,
            unitType: target.type,
            rentAmount: target.rent.replace(/[^0-9]/g, ""),
            bedrooms: String(target.bedrooms),
          });
          navigateToSubDashboard("edit_unit");
        }}
        onShareUnit={(target) => console.log("Share unit:", target.id)}
        onApplyLease={(target) => {
          setLeaseModalBuildingId(selectedBuilding.id);
          setLeaseModalUnitId(target.id);
          navigateToSubDashboard("apply_lease");
        }}
        onToggleHidden={(unitId) => {
          if (!selectedBuilding) return;
          const current = units.find((u) => u.id === unitId);
          if (!current) return;
          dispatch(
            updateUnitRecord({
              buildingId: selectedBuilding?.id ?? "",
              unitId,
              patch: { is_hidden: !current.isHidden },
            }),
          );
        }}
        onUpdateRent={(unitId, newRentNumeric) => {
          if (!selectedBuilding) return;
          dispatch(
            updateUnitRecord({
              buildingId: selectedBuilding?.id ?? "",
              unitId,
              patch: { rent_amount: Number(newRentNumeric) || 0 },
            }),
          );
        }}
        onUpdateImages={(unitId, updatedImages) => {
          if (!selectedBuilding) return;
          dispatch(
            updateUnitImagesRecord({
              landlordId,
              buildingId: selectedBuilding?.id ?? "",
              unitId,
              images: updatedImages,
            }),
          );
        }}
        onDeleteUnit={(target) => {
          if (!selectedBuilding) return;
          dispatch(
            deleteUnitRecord({
              buildingId: selectedBuilding?.id ?? "",
              unitId: target.id,
            }),
          );
          setUnitToDelete(null);
          navigateToSubDashboard("base");
        }}
      />
    );
  }

  if (
    selectedLeaseApplication &&
    currentSubDashboard === "lease_application_details"
  ) {
    return (
      <LandlordLeaseApplicationDetailsScreen
        application={selectedLeaseApplication}
        onBack={() => {
          dispatch(setSelectedApplication(null));
          navigateToSubDashboard("base");
        }}
        onApproveSuccess={async () => {
          await dispatch(
            updateLeaseStatusRecord({
              leaseId: selectedLeaseApplication.id,
              status: "Active",
            }),
          ).unwrap();
          dispatch(setSelectedApplication(null));
          navigateToSubDashboard("base");
        }}
        onRejectSuccess={async () => {
          await dispatch(
            updateLeaseStatusRecord({
              leaseId: selectedLeaseApplication.id,
              status: "Rejected",
            }),
          ).unwrap();
          dispatch(setSelectedApplication(null));
          navigateToSubDashboard("base");
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {/* 1. Dropdown input selector shell trigger */}
      <BuildingSelector
        label="Select a Building"
        selectedValue={selectedBuilding?.name ?? "No Building"}
        onPress={() => setIsModalVisible(true)}
      />

      {/* 2. Top Segmented Sub-Tab Navigator bar */}
      <SegmentTabs
        options={tabOptions}
        activeTabId={activeTab}
        onSelectTab={setActiveTab}
      />

      {/* 3. Dynamic Workspace Router Envelope */}
      {activeTab === "units" ? (
        <View style={styles.tabContentWrapper}>
          <FlatList
            data={units}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const cardItem: UnitItem = {
                id: item.id,
                name: item.name,
                rent: item.rent,
                type: item.type,
                bedrooms: item.bedrooms,
                status: item.status,
              };

              return (
                <View style={styles.unitRowWrapper}>
                  <UnitCard
                    item={cardItem}
                    onEdit={(id) => {
                      const targetUnit = units.find((u) => u.id === id);
                      if (targetUnit) {
                        setEditingUnit({
                          id: targetUnit.id,
                          unitLabel: targetUnit.name,
                          unitType: targetUnit.type,
                          rentAmount: targetUnit.rent.replace(/[^0-9]/g, ""),
                          bedrooms: String(targetUnit.bedrooms),
                        });
                        navigateToSubDashboard("edit_unit");
                      }
                    }}
                    onDelete={(id) => {
                      const target = units.find((u) => u.id === id);
                      if (target) {
                        setUnitToDelete(target);
                      }
                    }}
                    onShare={(id) => console.log(`Share unit ${id}`)}
                    onViewDetails={(id) => {
                      dispatch(selectUnit(id));
                      navigateToSubDashboard("unit_details");
                    }}
                  />

                  {item.isHidden && (
                    <View pointerEvents="none" style={styles.hiddenEyeBadge}>
                      <Ionicons
                        name="eye-off-outline"
                        size={16}
                        color="#F87171"
                      />
                    </View>
                  )}
                </View>
              );
            }}
            contentContainerStyle={styles.scrollListContent}
            showsVerticalScrollIndicator={false}
          />

          <ControlActionBar
            onFilterPress={() => setIsFilterOpen(true)}
            onSortPress={() => setIsSortOpen(true)}
            onAddPress={() => setIsFabOpen(true)}
          />
        </View>
      ) : activeTab === "extra" ? (
        <View style={styles.tabContentWrapper}>
          <LandlordExtraView onMenuPress={handleMenuNavigation} />
        </View>
      ) : (
        <View style={styles.tabContentWrapper}>
          <LandlordActionView
            leases={leases}
            onOpenLeaseDetails={handleOpenLeaseDetails}
            onOpenTenancyDetails={handleOpenTenancyDetails}
            onApproveLease={(lease) => {
              dispatch(
                updateLeaseStatusRecord({
                  leaseId: lease.id,
                  status: "Active",
                }),
              );
            }}
            onRejectLease={(lease) => {
              dispatch(
                updateLeaseStatusRecord({
                  leaseId: lease.id,
                  status: "Rejected",
                }),
              );
            }}
            onApproveTenancy={(tenancy) => {
              dispatch(
                updateLeaseStatusRecord({
                  leaseId: tenancy.id,
                  status: "Active",
                }),
              );
            }}
            onRejectTenancy={(tenancy) => {
              dispatch(
                updateLeaseStatusRecord({
                  leaseId: tenancy.id,
                  status: "Terminated",
                }),
              );
            }}
          />
        </View>
      )}

      {/* 4. THE GUEST/BUILDING INTERACTIVE SHEET SLIDE SELECTION MODAL LAYER */}
      <BuildingPickerModal
        visible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        buildings={buildings}
        selectedBuildingId={selectedBuilding?.id}
        onSelectBuilding={handleSelectBuilding}
      />

      <UnitsFilterModal
        isVisible={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onApplyFilters={(filters) => console.log("Applied filters:", filters)}
      />

      <UnitsSortModal
        isVisible={isSortOpen}
        selectedSort={sortOrder}
        onSelectSort={(order) => setSortOrder(order)}
        onClose={() => setIsSortOpen(false)}
      />

      <LandlordFabOverlay
        isOpen={isFabOpen}
        onClose={() => setIsFabOpen(false)}
        onAddBuildingPress={() => {
          setIsFabOpen(false);
          navigateToSubDashboard("add_building");
        }}
        onAddUnitPress={() => {
          setEditingUnit(null);
          setIsFabOpen(false); // Close the FAB overlay menu
          navigateToSubDashboard("add_unit"); // 💡 ROUTE DIRECTLY TO ADD UNIT SCREEN
        }}
        onApplyForLeasePress={() => {
          setIsFabOpen(false); // Close FAB overlay menu
          setIsLeaseModalVisible(true); // 💡 Triggers the lease unit selection modal
        }}
      />

      {/* LEASE APPLICATION MODAL */}
      <SelectLeaseUnitModal
        visible={isLeaseModalVisible}
        buildings={buildings.map((b) => ({
          id: b.id,
          name: b.name,
          units: (unitsByBuildingId[b.id] ?? []).map((u) => ({
            id: u.id,
            name: u.name,
          })), // Maps your units pool
        }))}
        initialBuildingId={leaseModalBuildingId || selectedBuilding?.id || ""}
        onCancel={() => setIsLeaseModalVisible(false)}
        onProceed={(buildingId, unitId) => {
          setLeaseModalBuildingId(buildingId);
          setLeaseModalUnitId(unitId);
          setIsLeaseModalVisible(false);
          navigateToSubDashboard("apply_lease"); // Routes to the lease application screen
        }}
      />

      {/* DELETE UNIT CONFIRMATION MODAL */}
      <DeleteUnitModal
        visible={Boolean(unitToDelete)}
        unitName={unitToDelete?.name}
        onCancel={() => setUnitToDelete(null)}
        onConfirm={() => {
          handleDeleteConfirmed();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121824",
    width: "100%",
    maxWidth: Platform.OS === "web" ? 600 : "100%",
    alignSelf: "center",
  },
  tabContentWrapper: {
    flex: 1,
    width: "100%",
  },
  scrollListContent: {
    paddingHorizontal: 16,
    paddingBottom: 100, // Safe padding spacer block so content clears the control bar overlay
  },
  unitRowWrapper: {
    position: "relative",
  },
  hiddenEyeBadge: {
    position: "absolute",
    right: 92,
    bottom: 24,
    width: 34,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(248, 113, 113, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
});
