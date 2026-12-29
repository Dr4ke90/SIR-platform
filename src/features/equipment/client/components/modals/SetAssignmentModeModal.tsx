"use client";

import { Alert, Button, Typography } from "@mui/material";
import { FormProvider, useForm } from "react-hook-form";

import Modal from "@/shared/components/ui/Modal";

import SetAssignmentModeForm from "@/features/equipment/client/components/forms/SetAssignmentModeForm";

import { useSetAssignmentMode } from "@/features/equipment/client/hooks/useSetAssignmentMode";

import { SET_ASSIGNMENT_MODE_INITIAL_STATE } from "@/features/equipment/client/states/setAssignmentModeInitialState";

import type {
  SetAssignmentModeFormValues,
  SetAssignmentModeResponse,
} from "@/features/equipment/types/setAssignmentMode.type";

interface SetAssignmentModeModalProps {
  open: boolean;
  equipmentIds: string[];
  onClose: () => void;
  onSuccess: (result: SetAssignmentModeResponse) => void;
}

const SetAssignmentModeModal = ({
  open,
  equipmentIds,
  onClose,
  onSuccess,
}: Readonly<SetAssignmentModeModalProps>) => {
  // Inițializăm formularul cu toate câmpurile necompletate.
  const methods = useForm<SetAssignmentModeFormValues>({
    defaultValues: SET_ASSIGNMENT_MODE_INITIAL_STATE,
  });

  const {
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting, errors },
  } = methods;

  // Gestionăm solicitarea către API.
  const { mutateAsync, reset: resetMutation } = useSetAssignmentMode();

  // Resetăm formularul și starea operațiunii la închidere.
  const handleClose = () => {
    reset(SET_ASSIGNMENT_MODE_INITIAL_STATE);
    resetMutation();
    onClose();
  };

  // Validăm formularul și transmitem datele către server.
  const onSubmit = async (values: SetAssignmentModeFormValues) => {
    // Verificăm existența echipamentelor selectate.
    if (equipmentIds.length === 0) {
      setError("root", {
        message: "Selectează cel puțin un echipament.",
      });
      return;
    }

    // Modul de alocare trebuie selectat explicit.
    if (!values.assignmentMode) {
      setError("assignmentMode", {
        message: "Selectează modul de alocare.",
      });
      return;
    }

    // Normalizăm motivul fără a modifica textul introdus.
    const reason = values.reason.trim();

    if (!reason) {
      setError("reason", {
        message: "Completează motivul operațiunii.",
      });
      return;
    }

    if (reason.length > 500) {
      setError("reason", {
        message: "Motivul nu poate depăși 500 de caractere.",
      });
      return;
    }

    let result: SetAssignmentModeResponse;

    try {
      // Salvăm modificările și așteptăm actualizarea cache-ului.
      result = await mutateAsync({
        equipmentIds,
        assignmentMode: values.assignmentMode,
        reason,
      });

      // Confirmăm procesarea întregului lot înainte de închiderea
      // modalului și eliminarea echipamentelor din selecția globală.
      if (
        result?.success !== true ||
        result.updatedCount !== equipmentIds.length
      ) {
        throw new Error(
          "Rezultatul operațiunii este incomplet. Verifică inventarul înainte de a reîncerca.",
        );
      }
    } catch (error) {
      // Păstrăm formularul deschis dacă operațiunea eșuează.
      setError("root", {
        message:
          error instanceof Error
            ? error.message
            : "Stabilirea modului de alocare a eșuat.",
      });

      return;
    }

    // Închidem modalul și notificăm componenta părinte.
    handleClose();
    onSuccess(result);
  };

  return (
    <FormProvider {...methods}>
      <Modal.Window
        open={open}
        title="Stabilire mod de alocare"
        maxWidth="sm"
        onClose={isSubmitting ? undefined : handleClose}
        actions={
          <>
            <Button onClick={handleClose} disabled={isSubmitting}>
              Anulează
            </Button>

            <Button
              variant="contained"
              onClick={handleSubmit(onSubmit)}
              disabled={isSubmitting || equipmentIds.length === 0}
            >
              {isSubmitting ? "Se salvează..." : "Confirmă"}
            </Button>
          </>
        }
      >
        {/* Numărul echipamentelor incluse în operațiune */}
        <Typography variant="body2" className="px-4 pt-4">
          Echipamente selectate: <strong>{equipmentIds.length}</strong>
        </Typography>

        {/* Formularul pentru stabilirea modului de alocare */}
        <SetAssignmentModeForm />

        {/* Afișăm erorile returnate de server */}
        {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
      </Modal.Window>
    </FormProvider>
  );
};

export default SetAssignmentModeModal;
