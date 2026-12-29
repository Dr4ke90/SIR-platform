"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  Divider,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowDropDown from "@mui/icons-material/ArrowDropDown";
import { useForm, useWatch } from "react-hook-form";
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
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import { getEquipmentDocumentActions } from "@/features/equipment/utils/getEquipmentDocumentActions";
import { invalidateEquipmentQueries } from "@/features/equipment/client/queries/invalidateEquipmentQueries";
import { EQUIPMENT_DOCUMENT_ACTION_LABELS } from "@/features/equipment/constants/equipmentDocumentActions";

import type { EquipmentDocumentAction } from "@/features/equipment/types/equipmentAction.type";
import StockStatusLabel from "@/features/equipment/client/components/StockStatusLabel";

// Meniul acceptă atât documente complete, cât și articole
// provenite din lista paginată a inventarului.
type StockStatusMenuItem = EquipmentType | EquipmentListItem;

type Props = Readonly<{
  item: StockStatusMenuItem;
  editable: boolean;
  rooms?: Stockroom[];

  // Acțiunile autorizate și implementate pentru documente.
  documentHandlers?: Partial<
    Record<EquipmentDocumentAction, (item: StockStatusMenuItem) => void>
  >;
}>;

export default function StockStatusMenu({
  item,
  editable,
  rooms,
  documentHandlers,
}: Props) {
  const { user } = useUser();

  // Gestionăm deschiderea meniului și statusul selectat.
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [selected, setSelected] = useState<StockStatus>();

  // Determinăm statusul curent al echipamentului.
  const current = stockLabel(item);

  // Pentru articolele paginate utilizăm statusul anterior
  // calculat de serviciul de inventar.
  const manualStatuses = nextStatuses(
    item,
    "statusBeforeLoss" in item ? item.statusBeforeLoss : undefined,
  );

  // Determinăm operațiunile care necesită proces-verbal.
  const documentActions = getEquipmentDocumentActions(item);

  // Identificăm echipamentele aflate în custodia unui angajat.
  const hasCustodian = Boolean(
    item.custodianId && item.custodianId !== "E0000",
  );

  // Pentru echipamentele atribuite verificăm gestiunea de origine.
  // Pentru echipamentele din stoc verificăm gestiunea curentă.
  const roomId = hasCustodian ? item.originRoomId : item.stockroomId;

  // Verificăm dacă utilizatorul administrează gestiunea.
  const hasRoomAccess = Boolean(
    roomId && rooms?.some((room) => room.authorized && room.id === roomId),
  );

  // Echipamentele istorice fără gestiune de origine
  // pot fi gestionate exclusiv de administrator.
  const requiresAdmin =
    current === "Neclasificat" || (hasCustodian && !item.originRoomId);

  // Verificăm drepturile asupra echipamentului.
  const allowed =
    editable && (requiresAdmin ? user?.role === "admin" : hasRoomAccess);
  const hasManualStatuses = manualStatuses.length > 0;
  const hasDocumentActions = documentActions.length > 0;

  // Selectăm mesajul explicativ pentru echipamentele
  // care nu permit operațiuni.
  let hint = "Schimbarea necesită drept de editare și acces la gestiune.";

  if (current === "Neclasificat") {
    hint = "Un administrator poate prelua echipamentul în gestiune.";
  } else if (current === "Casat") {
    hint = "Echipamentul a fost casat definitiv.";
  } else if (current === "Pierdut" && allowed && !hasManualStatuses) {
    hint =
      "Recuperarea este indisponibilă. Verifică istoricul și custodia echipamentului.";
  } else if (allowed && !hasManualStatuses && !hasDocumentActions) {
    hint = "Nu există operațiuni disponibile pentru acest echipament.";
  }

  // Afișăm doar indicatorul de status dacă utilizatorul
  // nu are acces sau nu există operațiuni disponibile.
  if (!allowed || (!hasManualStatuses && !hasDocumentActions)) {
    return (
      <Tooltip title={hint}>
        <span>
          <StockStatusLabel status={current} />
        </span>
      </Tooltip>
    );
  }

  return (
    <div>
      {/* Butonul principal cu statusul echipamentului. */}
      <Button
        size="small"
        color="inherit"
        endIcon={<ArrowDropDown />}
        aria-label={`Acțiuni pentru ${item.id} · ${current}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        sx={{
          textTransform: "none",
          fontSize: "inherit",
          p: 0,
        }}
        onClick={(event) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
        }}
      >
        <StockStatusLabel status={current} />
      </Button>

      {/* Meniul operațiunilor disponibile. */}
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        onClick={(event) => event.stopPropagation()}
        slotProps={{
          paper: {
            sx: {
              minWidth: 230,
              borderRadius: 2,
            },
          },
        }}
      >
        {/* Secțiunea modificărilor manuale de status. */}
        {hasManualStatuses && (
          <ListSubheader
            disableSticky
            sx={{
              fontSize: 11,
              fontWeight: 700,
              lineHeight: "32px",
              letterSpacing: 0.6,
              color: "text.secondary",
            }}
          >
            {current === "Neclasificat"
              ? "PRELUARE ÎN GESTIUNE"
              : "MODIFICARE STATUS"}
          </ListSubheader>
        )}

        {manualStatuses.map((status) => (
          <MenuItem
            key={status}
            dense
            onClick={() => {
              setAnchor(null);
              setSelected(status);
            }}
          >
            {/* Afișăm explicit operațiunea de recuperare. */}
            {current === "Pierdut" ? (
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2">
                  Recuperează echipamentul →
                </Typography>

                <StockStatusLabel status={status} />
              </Stack>
            ) : (
              <StockStatusLabel status={status} />
            )}
          </MenuItem>
        ))}

        {/* Separator între operațiunile manuale și documente. */}
        {hasManualStatuses && hasDocumentActions && (
          <Divider sx={{ my: 0.5 }} />
        )}

        {/* Secțiunea operațiunilor prin proces-verbal. */}
        {hasDocumentActions && (
          <ListSubheader
            disableSticky
            sx={{
              fontSize: 11,
              fontWeight: 700,
              lineHeight: "32px",
              letterSpacing: 0.6,
              color: "text.secondary",
            }}
          >
            PROCESE-VERBALE
          </ListSubheader>
        )}

        {documentActions.map((action) => {
          const handler = documentHandlers?.[action];

          return (
            <MenuItem
              key={action}
              dense
              disabled={!handler}
              onClick={() => {
                setAnchor(null);
                handler?.(item);
              }}
            >
              <ListItemIcon>
                <DescriptionOutlinedIcon fontSize="small" />
              </ListItemIcon>

              <ListItemText
                primary={EQUIPMENT_DOCUMENT_ACTION_LABELS[action]}
              />
            </MenuItem>
          );
        })}
      </Menu>

      {/* Reutilizăm modalul existent pentru modificările manuale. */}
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
// Montăm formularul doar pentru articolul selectat.
function ConfirmStatus({
  item,
  rooms,
  status,
  close,
}: Pick<Props, "item" | "rooms"> & {
  status: StockStatus;
  close: () => void;
}) {
  const cache = useQueryClient();

  // Inițializăm formularul de confirmare.
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{
    reason: string;
    stockroomId?: string;
  }>({
    defaultValues: {
      reason: "",
      stockroomId: "",
    },
  });

  // Urmărim motivul pentru afișarea numărului de caractere.
  const reason = useWatch({
    control,
    name: "reason",
  });

  // Determinăm tipul operațiunii.
  const current = stockLabel(item);

  // Identificăm tipul operațiunii selectate.
  const isInitialAssignment = current === "Neclasificat";

  const isLoss = status === "Pierdut";

  const isRecovery = current === "Pierdut";

  // Evităm confundarea recuperării cu propunerea pentru casare.
  const isDisposalProposal = status === "De casat" && !isRecovery;

  // Declararea pierderii nu anulează propunerea de casare.
  const isDisposalCancellation = current === "De casat" && !isLoss;

  // Selectarea gestiunii este necesară doar la preluarea inițială.
  const needsRoom = isInitialAssignment;

  // Configurația implicită a modalului.
  let title = "Schimbare status";
  let reasonLabel = "Motivul schimbării";
  let confirmLabel = "Salvează";

  // Adaptăm textele în funcție de operațiunea selectată.
  if (isInitialAssignment) {
    title = "Preluare în gestiune";
    reasonLabel = "Motivul preluării";
    confirmLabel = "Preia în gestiune";
  } else if (isLoss) {
    title = "Declarare pierdere";
    reasonLabel = "Circumstanțele pierderii";
    confirmLabel = "Declară pierdut";
  } else if (isRecovery) {
    title = "Recuperare echipament";
    reasonLabel = "Circumstanțele recuperării";
    confirmLabel = "Confirmă recuperarea";
  } else if (isDisposalProposal) {
    title = "Propunere pentru casare";
    reasonLabel = "Motivul propunerii pentru casare";
    confirmLabel = "Propune pentru casare";
  } else if (isDisposalCancellation) {
    title = "Anulare propunere de casare";
    reasonLabel = "Motivul anulării propunerii";
    confirmLabel = "Confirmă anularea";
  }

  // Validăm și transmitem modificarea către server.
  const submit = handleSubmit(async (values) => {
    const normalizedReason = values.reason.trim();

    // Respingem justificările formate exclusiv din spații.
    if (!normalizedReason) {
      setError("reason", {
        type: "required",
        message: "Specifică motivul operațiunii.",
      });

      return;
    }

    // Respectăm limita stabilită și pe server.
    if (values.reason.length > 500) {
      setError("reason", {
        type: "maxLength",
        message: "Motivul poate conține maximum 500 de caractere.",
      });

      return;
    }

    try {
      await changeEquipmentStatus(item.id, {
        status,
        reason: normalizedReason,

        // Transmitem gestiunea doar dacă operațiunea o necesită.
        ...(needsRoom && {
          stockroomId: values.stockroomId,
        }),
      });

      // Invalidăm interogările afectate de schimbarea statusului.
      await invalidateEquipmentQueries(cache, {
        equipmentIds: [item.id],
        statistics: true,
      });

      close();
    } catch (error) {
      setError("root", {
        message:
          error instanceof Error
            ? error.message
            : "Modificarea statusului a eșuat.",
      });
    }
  });

  return (
    <Modal.Window
      open
      title={`${title} · ${item.id}`}
      onClose={isSubmitting ? undefined : close}
      actions={
        <>
          <Button disabled={isSubmitting} onClick={close}>
            Anulează
          </Button>

          <Button
            variant="contained"
            color={
              isLoss
                ? "error"
                : isRecovery
                  ? "success"
                  : isDisposalProposal
                    ? "secondary"
                    : "primary"
            }
            disabled={
              isSubmitting ||
              reason.length > 500 ||
              (needsRoom && !rooms?.length)
            }
            onClick={submit}
          >
            {isSubmitting ? "Se salvează..." : confirmLabel}
          </Button>
        </>
      }
    >
      <Stack spacing={2} className="p-3">
        {/* Informațiile de identificare ale echipamentului. */}
        <Stack spacing={0.5}>
          <Typography variant="subtitle1" fontWeight={600}>
            {item.type} · {item.model}
          </Typography>

          <Typography variant="body2" color="text.secondary">
            Serie: {item.series || "—"}
          </Typography>
        </Stack>

        <Divider />

        {/* Prezentăm tranziția de status înainte de confirmare. */}
        <Stack direction="row" spacing={2} alignItems="center">
          <StockStatusLabel status={current} />

          <Typography color="text.secondary">→</Typography>

          <StockStatusLabel status={status} />
        </Stack>

        {/* Informăm utilizatorul despre declararea pierderii. */}
        {isLoss && (
          <Alert severity="warning">
            Echipamentul va fi declarat pierdut. Responsabilul, proiectul și
            gestiunea asociată vor fi păstrate. Operațiunile de mișcare vor fi
            indisponibile până la recuperare.
          </Alert>
        )}

        {/* Explicăm restaurarea automată a statusului anterior. */}
        {isRecovery && (
          <Alert severity="success">
            Echipamentul va reveni la statusul anterior pierderii, respectiv{" "}
            <strong>{status}</strong>. Informațiile existente despre custodie și
            alocare vor fi păstrate.
          </Alert>
        )}

        {/* Informăm utilizatorul despre propunerea de casare. */}
        {isDisposalProposal && (
          <Alert severity="warning">
            Echipamentul va fi propus pentru casare. Casarea definitivă necesită
            întocmirea unui proces-verbal.
          </Alert>
        )}

        {/* Informăm utilizatorul despre anularea propunerii. */}
        {isDisposalCancellation && (
          <Alert severity="info">
            Propunerea de casare va fi anulată. Echipamentul va reveni în
            gestiune cu statusul selectat.
          </Alert>
        )}

        {/* Selectarea gestiunii pentru preluarea inițială. */}
        {needsRoom && (
          <Select
            required
            name="stockroomId"
            label="Gestiune de recepție"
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

        {/* Justificarea obligatorie a operațiunii. */}
        <Stack spacing={0.5}>
          <Field
            required
            requiredText="Specifică motivul operațiunii."
            name="reason"
            label={reasonLabel}
            control={control}
            multiline
            minRows={3}
            disabled={isSubmitting}
          />

          {/* Afișăm numărul de caractere introduse. */}
          <Typography
            variant="caption"
            color={reason.length > 500 ? "error" : "text.secondary"}
            textAlign="right"
          >
            {reason.length}/500
          </Typography>
        </Stack>

        {/* Afișăm eventualele erori returnate de server. */}
        {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
      </Stack>
    </Modal.Window>
  );
}
