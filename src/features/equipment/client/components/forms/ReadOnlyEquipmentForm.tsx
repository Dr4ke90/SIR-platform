import { paths } from "@/config/navigation/navigation.config";
import { can, device } from "@/features/permissions/policy";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { Box, Button } from "@mui/material";
import { useForm, useFormContext, useWatch } from "react-hook-form";
import { useEffect, useMemo } from "react";
import useSelectedElement from "@/features/handovers/client/hooks/useSelectedElement";
import { useItemsList } from "@/shared/contexts/ItemsListContext";
import ReadOnlyInput from "@/shared/components/ui/ReadOnlyInput";
import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";
import { HandoverSheet } from "@/features/handovers/types/handoverSheet.type";
import { EQUIPMENT_INITIAL_STATE } from "@/features/equipment/client/states/equipmentInitialState";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { usePathname } from "next/navigation";
import { canMove } from "@/features/equipment/utils/custodyRules";

const ReadOnlyEquipmentForm = () => {
  const { data } = useEquipment();
  const { user } = useUser();
  const equimentList = useMemo(
    () => (data ?? []).filter((item) => can(user, device(item), "edit")),
    [data, user],
  );
  const { addItem } = useItemsList<EquipmentType>();
  const location = usePathname();

  const {
    control: equipmentFormControl,
    handleSubmit: handleSubmitEquipment,
    reset: resetEquipment,
  } = useForm<EquipmentType>({
    defaultValues: EQUIPMENT_INITIAL_STATE,
  });

  const watchedEqValues = useWatch({ control: equipmentFormControl });
  const { id } = watchedEqValues;

  const { control: handoverFormControl } = useFormContext<HandoverSheet>();
  const watchedHandoverValues = useWatch({ control: handoverFormControl });

  // Extragem informațiile necesare verificării eligibilității.
  const { stockroomId, handoverPersonId, projectId } = watchedHandoverValues;

  // Aplicăm regulile comune de custodie pentru predare și retur.
  const equipmentList = useMemo(() => {
    if (!stockroomId) return [];

    const returning = location === paths.returns;

    // Returul necesită identificarea responsabilului și proiectului.
    if (returning && (!handoverPersonId || !projectId)) {
      return [];
    }

    return equimentList.filter((item) =>
      canMove(
        item,
        returning,
        stockroomId,
        handoverPersonId ?? "",
        projectId ?? "",
      ),
    );
  }, [location, equimentList, stockroomId, handoverPersonId, projectId]);

  const selectedElement = useSelectedElement(id, equipmentList);

  useEffect(() => {
    if (!selectedElement) return;

    resetEquipment({
      ...selectedElement,
    });
  }, [selectedElement, resetEquipment]);

  const onSubmit = (data: EquipmentType) => {
    if (!data.id || !equipmentList.some((item) => item.id === data.id)) return;

    addItem(data);
    resetEquipment(EQUIPMENT_INITIAL_STATE);
  };

  return (
    <Box component="form" autoComplete="off" className="p-2">
      <Box className="flex flex-col">
        <ControlledAutocomplete
          name="id"
          control={equipmentFormControl}
          requiredText="Selectarea unui echipament este obligatorie"
          label="Echipament:"
          options={equipmentList}
          optionLabel="id"
        />

        <ReadOnlyInput value={watchedEqValues.type ?? ""} label="Tip:" />
        <ReadOnlyInput value={watchedEqValues.model ?? ""} label="Model:" />
        <ReadOnlyInput value={watchedEqValues.series ?? ""} label="Serie:" />
        <ReadOnlyInput value={watchedEqValues.status ?? ""} label="Stare:" />
      </Box>
      <Box className="flex justify-center mt-3">
        <Button variant="outlined" onClick={handleSubmitEquipment(onSubmit)}>
          Adauga
        </Button>
      </Box>
    </Box>
  );
};

export default ReadOnlyEquipmentForm;
