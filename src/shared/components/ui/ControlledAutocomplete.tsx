import {
  Autocomplete,
  Box,
  TextField,
  IconButton,
  Tooltip,
} from "@mui/material";

import ControlPointIcon from "@mui/icons-material/ControlPoint";
import { Control, Controller } from "react-hook-form";

type ControlledAutocompleteProps = {
  control: Control<any>;
  required?: boolean;
  requiredText?: string;
  name: string;
  label?: string;
  options?: any[];
  className?: string;
  optionLabel: string;
  disabled?: boolean;
  onAdd?: () => void;
  addTooltip?: string;
};

const ControlledAutocomplete = ({
  control,
  required = false,
  requiredText,
  name,
  label,
  className,
  options = [],
  disabled = false,
  onAdd,
  addTooltip = "Adaugă",
  optionLabel,
}: ControlledAutocompleteProps) => {
  return (
    <Box
      className={className}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
      }}
    >
      <Controller
        name={name}
        control={control}
        rules={{ required: required ? requiredText || true : false }}
        render={({
          field: { onChange, value, ...field },
          fieldState: { error },
        }) => (
          <Autocomplete
            {...field}
            fullWidth
            disabled={disabled}
            options={options}
            getOptionLabel={(option) => option?.[optionLabel] || ""}
            value={options?.find((p) => p.id === value) || null}
            isOptionEqualToValue={(option, val) => {
              if (!val) return false;
              if (typeof val === "string") return option.id === val;
              return option.id === val.id;
            }}
            onChange={(_, newValue) => {
              onChange(newValue ? newValue.id : "");
            }}
            renderOption={(props, option) => (
              <li {...props} key={option.id ?? option.name}>
                {option[optionLabel]}
              </li>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label={label}
                error={!!error}
                required={required}
                helperText={error?.message}
                size="small"
                sx={{ margin: "2px 0 2px 0" }}
              />
            )}
            noOptionsText="Nu există opțiuni"
            loadingText="Se încarcă..."
            clearText="Șterge"
            openText="Deschide"
            closeText="Închide"
          />
        )}
      />

      {/* Afișăm butonul doar dacă este permisă crearea unei entități */}
      {onAdd && (
        <Tooltip title={addTooltip}>
          <IconButton
            type="button"
            onClick={onAdd}
            disabled={disabled}
            aria-label={addTooltip}
            color="primary"
            size="small"
          >
            <ControlPointIcon fontSize="medium" />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
};

export default ControlledAutocomplete;
