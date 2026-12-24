"use client";

import { Alert, Button, Typography } from "@mui/material";
import { FormProvider, useForm } from "react-hook-form";

import Modal from "@/shared/components/ui/Modal";
import AssignStockroomForm from "../forms/AssignStockroomForm";

import { ASSIGN_STOCKROOM_INITIAL_STATE } from "@/features/equipment/client/states/assignStockroomInitialState";

import type {
  AssignStockroomFormValues,
  AssignStockroomPayload,
} from "@/features/equipment/types/assignStockroom.type";

interface AssignStockroomModalProps {
  open: boolean;
  equipmentIds: string[];
  onClose: () => void;
  onConfirm: (payload: AssignStockroomPayload) => Promise<void>;
}

const AssignStockroomModal = ({
  open,
  equipmentIds,
  onClose,
  onConfirm,
}: Readonly<AssignStockroomModalProps>) => {
  // Inițializăm formularul cu valorile implicite.
  const methods = useForm<AssignStockroomFormValues>({
    defaultValues: ASSIGN_STOCKROOM_INITIAL_STATE,
  });

  const {
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting, errors },
  } = methods;

  // Resetăm formularul la închiderea modalului.
  const handleClose = () => {
    reset(ASSIGN_STOCKROOM_INITIAL_STATE);
    onClose();
  };

  // Validăm formularul și construim datele pentru API.
  const onSubmit = async (values: AssignStockroomFormValues) => {
    if (!values.status || equipmentIds.length === 0) return;

    if (!values.reason.trim()) {
      setError("reason", {
        message: "Completează motivul operațiunii.",
      });
      return;
    }

    const payload: AssignStockroomPayload = {
      equipmentIds,
      stockroomId: values.stockroomId,
      status: values.status,
      reason: values.reason.trim(),
    };

    try {
      await onConfirm(payload);

      handleClose();
    } catch (error) {
      // Afișăm mesajul operațiunii pentru identificarea problemei.
      setError("root", {
        message:
          error instanceof Error
            ? error.message
            : "Preluarea în gestiune a eșuat.",
      });
    }
  };

  return (
    <FormProvider {...methods}>
      <Modal.Window
        open={open}
        title="Preluare în gestiune"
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

        <AssignStockroomForm />

        {/* Afișăm eventualele erori ale operațiunii */}
        {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
      </Modal.Window>
    </FormProvider>
  );
};

export default AssignStockroomModal;
