"use client";

import { useState } from "react";
import { Alert, Button, Menu, MenuItem, Stack, Tooltip } from "@mui/material";
import ArrowDropDown from "@mui/icons-material/ArrowDropDown";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import type { Stockroom } from "@/features/stockrooms/types/stockroom.type";
import Modal from "@/shared/components/ui/Modal";
import Field from "@/shared/components/ui/ControlledTextField";
import Select from "@/shared/components/ui/ControlledAutocomplete";
import {
  stockLabel,
  type StockStatus,
} from "../../types/equipmentAssignment.type";
import type { EquipmentType } from "../../types/equipment.type";
import { nextStatuses } from "../../utils/custodyRules";
import { changeEquipmentStatus } from "../api/changeEquipmentStatus";

import StockStatusLabel from "@/features/equipment/client/components/StockStatusLabel";

type Props = Readonly<{
  item: EquipmentType;
  editable: boolean;
  rooms?: Stockroom[];
}>;

export default function StockStatusMenu({ item, editable, rooms }: Props) {
  const { user } = useUser();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [selected, setSelected] = useState<StockStatus>();
  const current = stockLabel(item);
  const options = nextStatuses(item);
  const roomId = item.stockroomId || item.originRoomId;
  const allowed =
    editable &&
    (item.stockStatus
      ? rooms?.some((room) => room.authorized && room.id === roomId)
      : user?.role === "admin");
  let hint = "Schimbarea necesită drept de editare și acces la gestiune.";

  if (current === "Neclasificat") {
    hint =
      "Articol vechi fără custode și fără status operațional. Un administrator îl poate prelua în gestiune.";
  } else if (current === "Casat") {
    hint = "Articolul a fost casat.";
  }

  if (!allowed || !options.length)
    return (
      <Tooltip title={hint}>
        <span>
          <StockStatusLabel status={current} />
        </span>
      </Tooltip>
    );
  return (
    <div>
      <Button
        size="small"
        color="inherit"
        endIcon={<ArrowDropDown />}
        aria-label={"Schimbă statusul pentru " + item.id + " · " + current}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        sx={{ textTransform: "none", fontSize: "inherit", p: 0 }}
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
        }}
      >
        <StockStatusLabel status={current} />
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {options.map((status) => (
          <MenuItem
            key={status}
            onClick={() => {
              setAnchor(null);
              setSelected(status);
            }}
          >
            <StockStatusLabel status={status} />
          </MenuItem>
        ))}
      </Menu>
      {selected && (
        <ConfirmStatus
          item={item}
          rooms={rooms}
          status={selected}
          close={() => setSelected(undefined)}
        />
      )}
    </div>
  );
}

// Montăm formularul doar pentru articolul selectat.
function ConfirmStatus({
  item,
  rooms,
  status,
  close,
}: Omit<Props, "editable"> & { status: StockStatus; close: () => void }) {
  const cache = useQueryClient();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ reason: string; stockroomId?: string }>();
  const needsRoom = !item.stockroomId && !item.originRoomId;
  const submit = handleSubmit(async (values) => {
    try {
      await changeEquipmentStatus(item.id, { ...values, status });
      await Promise.all(
        ["equipmentIt", "projects", "employees"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
      close();
    } catch (error) {
      setError("root", { message: (error as Error).message });
    }
  });
  return (
    <Modal.Window
      open
      title={"Schimbă statusul · " + item.id}
      onClose={isSubmitting ? undefined : close}
      actions={
        <>
          <Button disabled={isSubmitting} onClick={close}>
            Anulează
          </Button>
          <Button
            variant="contained"
            disabled={isSubmitting || (needsRoom && !rooms?.length)}
            onClick={submit}
          >
            Salvează
          </Button>
        </>
      }
    >
      <Stack spacing={2} className="p-3">
        <Stack direction="row" spacing={2}>
          <StockStatusLabel status={stockLabel(item)} />
          <span>→</span>
          <StockStatusLabel status={status} />
        </Stack>
        {needsRoom && (
          <Select
            required
            name="stockroomId"
            label={
              item.custodianId && item.custodianId !== "E0000"
                ? "Gestiune de origine"
                : "Gestiune de recepție"
            }
            control={control}
            options={rooms ?? []}
            optionLabel="name"
          />
        )}
        {needsRoom && rooms?.length === 0 && (
          <Alert severity="info">
            Creează întâi o gestiune în Organizare → Gestiuni.
          </Alert>
        )}
        {status === "Casat" && (
          <Alert severity="warning">Casarea este definitivă.</Alert>
        )}
        <Field
          required
          name="reason"
          label="Motivul schimbării"
          control={control}
          multiline
        />
        {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
      </Stack>
    </Modal.Window>
  );
}
