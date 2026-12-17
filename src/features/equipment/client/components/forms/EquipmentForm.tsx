import { device } from "@/features/permissions/policy";
import { usePermissions } from "@/features/permissions/client/usePermissions";
import { Box, TextField } from "@mui/material";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";
import ControlledNumberField from "@/shared/components/ui/ControlledNumberField";
import ControlledStringAutocomplete from "@/shared/components/ui/ControlledStringAutocomplete";
import { EQUIPMENT_TYPES } from "@/features/equipment/constants/equipmentTypes";
import { useEquipmentFormContext } from "@/features/equipment/client/contexts/EquipmentFormContext";

export const EquipmentForm = ({
  quantity,
  setQuantity,
}: {
  quantity: number;
  setQuantity: (quantity: number) => void;
}) => {
  const allowed = usePermissions();
  const { methods } = useEquipmentFormContext();
  const { control } = methods;

  return (
    <Box className="flex flex-col gap-2">
      <ControlledStringAutocomplete
        name="type"
        control={control}
        label="Tip"
        options={EQUIPMENT_TYPES.filter((type) => allowed(device({ type }), "create"))}
        requiredText="Selectarea unui tip este obligatorie"
        className="w-full"
      />

      <ControlledTextField
        name="model"
        control={control}
        required={true}
        requiredText=""
        label="Model"
        className="w-full"
      />

      <ControlledTextField
        name="config"
        control={control}
        required={false}
        requiredText=""
        label="Configuratie"
        className="w-full"
      />

      <Box className="flex flex gap-2">
        <ControlledNumberField
          name="price"
          control={control}
          required={true}
          requiredText=""
          label="Pret"
          className="w-full"
        />

        <TextField
          value={quantity ?? 0}
          size="small"
          label="Cantitate"
          onChange={(e) => {
            const onlyNumbers = e.target.value.replaceAll(/\D/g, "");
            setQuantity(onlyNumbers === "" ? 0 : Number(onlyNumbers));
          }}
          autoComplete="off"
          sx={{ margin: "2px 0 2px 0" }}
        />
      </Box>
    </Box>
  );
};
