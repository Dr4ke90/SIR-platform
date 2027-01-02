"use client";

import { useState } from "react";

import { Alert, Button, CircularProgress, Snackbar } from "@mui/material";

import Modal, { useModal } from "@/shared/components/ui/Modal";

import CreateMovementForm from "@/features/movements/client/components/forms/CreateMovementForm";

import type { CreateMovementResponse } from "@/features/movements/types/createMovement.type";

// Fereastra principală pentru crearea proceselor-verbale.
export const CreateMovementModal = () => {
  const { closeModal } = useModal();

  // Gestionăm starea operațiunii de salvare.
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Controlăm disponibilitatea salvării independent de încărcare.
  const [isSaveDisabled, setIsSaveDisabled] = useState(false);

  // Păstrăm notificarea independent de conținutul modalului.
  const [successMessage, setSuccessMessage] = useState("");

  // Închidem formularul după confirmarea salvării
  // și afișăm numărul definitiv al documentului.
  const handleSuccess = (result: CreateMovementResponse) => {
    closeModal();

    const equipmentLabel =
      result.equipmentCount === 1 ? "echipament" : "echipamente";

    setSuccessMessage(
      `Procesul-verbal ${result.id} a fost creat cu succes. ` +
        `${result.equipmentCount} ${equipmentLabel}.`,
    );
  };

  return (
    <>
      <Modal.Content
        name="create-movement"
        maxWidth="xl"
        titleId="create-movement-title"
        scrollable
        disableClose={isSubmitting}
      >
        {/* Antetul ferestrei */}
        <Modal.Header
          title="Creează proces-verbal"
          titleId="create-movement-title"
          hideClose={isSubmitting}
        />

        {/* Formularul dinamic al procesului-verbal */}
        <Modal.Body>
          <CreateMovementForm
            onSuccess={handleSuccess}
            onSubmittingChange={setIsSubmitting}
            onSaveDisabledChange={setIsSaveDisabled}
          />
        </Modal.Body>

        {/* Acțiunile formularului */}
        <Modal.Actions>
          <Button type="button" onClick={closeModal} disabled={isSubmitting}>
            Anulează
          </Button>

          <Button
            type="submit"
            form="create-movement-form"
            variant="contained"
            disabled={isSubmitting || isSaveDisabled}
            startIcon={
              isSubmitting ? (
                <CircularProgress size={18} color="inherit" />
              ) : undefined
            }
          >
            {isSubmitting ? "Se salvează..." : "Salvează"}
          </Button>
        </Modal.Actions>
      </Modal.Content>

      {/* Notificarea rămâne vizibilă după închiderea modalului */}
      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={4500}
        anchorOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
        onClose={(_, reason) => {
          if (reason !== "clickaway") {
            setSuccessMessage("");
          }
        }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() => setSuccessMessage("")}
          sx={{ width: "100%" }}
        >
          {successMessage}
        </Alert>
      </Snackbar>
    </>
  );
};

export default CreateMovementModal;
