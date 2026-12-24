"use client";

import Modal from "@/shared/components/ui/Modal";
import CreateMovementForm from "@/features/movements/client/components/forms/CreateMovementForm";
// Fereastra principală pentru crearea proceselor-verbale.
export const CreateMovementModal = () => {
  return (
    <Modal.Content
      name="create-movement"
      maxWidth="xl"
      titleId="create-movement-title"
      scrollable
    >
      {/* Antetul ferestrei */}
      <Modal.Header
        title="Creează proces-verbal"
        titleId="create-movement-title"
      />

      {/* Formularul dinamic al procesului-verbal */}
      <Modal.Body>
        <CreateMovementForm />
      </Modal.Body>
    </Modal.Content>
  );
};

export default CreateMovementModal;
