"use client";

import { useEffect } from "react";
import axios from "axios";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import dayjs from "dayjs";

import { Alert, Box, Button, Divider, Paper, Typography } from "@mui/material";

import ArrowBack from "@mui/icons-material/ArrowBack";

import Loader from "@/shared/components/ui/Loader";

import { usePermissions } from "@/features/permissions/client/usePermissions";
import { device } from "@/features/permissions/policy";

import { useEquipmentById } from "@/features/equipment/client/hooks/useEquipmentById";
import { useUpdateEquipment } from "@/features/equipment/client/hooks/useUpdateEquipment";

import { EQUIPMENT_EDIT_FORM_INITIAL_STATE } from "@/features/equipment/client/states/equipmentEditForm.state";

import { getEquipmentFormValues } from "@/features/equipment/client/utils/getEquipmentFormValues";

import type { EquipmentEditForm } from "@/features/equipment/types/equipmentEditForm.type";
import EquipmentHeader from "@/features/equipment/client/components/details/EquipmentHeader";
import EquipmentIdentification from "@/features/equipment/client/components/details/EquipmentIdentification";
import EquipmentAllocation from "@/features/equipment/client/components/details/EquipmentAllocation";
import EquipmentPurchase from "@/features/equipment/client/components/details/EquipmentPurchase";
import EquipmentNotes from "@/features/equipment/client/components/details/EquipmentNotes";
import EquipmentActivity from "@/features/equipment/client/components/details/EquipmentActivity";

// Pagina de detalii și editare a echipamentului.
export default function EquipmentDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const allowed = usePermissions();

  // Identificăm echipamentul solicitat.
  const equipmentId = params.id;

  // Încărcăm exclusiv echipamentul solicitat.
  const { data, isLoading, isError, error } = useEquipmentById(equipmentId);

  // Pregătim operațiunea de actualizare.
  const {
    mutateAsync: updateEquipment,
    isError: isUpdateError,
    isPending,
  } = useUpdateEquipment();

  // Verificăm dreptul de vizualizare pentru categoria articolului.
  const equipment = data && allowed(device(data), "view") ? data : undefined;

  // Identificăm echipamentele inexistente sau inaccesibile.
  const unavailable =
    axios.isAxiosError(error) &&
    (error.response?.status === 403 || error.response?.status === 404);

  // Verificăm dreptul de editare pentru categoria articolului.
  const editable = Boolean(equipment && allowed(device(equipment), "edit"));

  // Gestionăm toate secțiunile editabile printr-un singur formular.
  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isDirty, isSubmitting, dirtyFields },
  } = useForm<EquipmentEditForm>({
    defaultValues: EQUIPMENT_EDIT_FORM_INITIAL_STATE,
    disabled: !editable,
    mode: "onChange",
  });

  // Sincronizăm formularul cu datele echipamentului.
  // Păstrăm modificările locale la reîncărcarea datelor.
  useEffect(() => {
    if (!equipment || isPending || isSubmitting) return;

    reset(getEquipmentFormValues(equipment), {
      keepDirtyValues: true,
    });
  }, [equipment, reset, isPending, isSubmitting]);

  // Salvăm exclusiv proprietățile modificate în formular.
  const handleSaveEquipment = handleSubmit(async (values) => {
    if (!equipment || !editable || isPending) return;

    const payload: Partial<EquipmentEditForm> = {};

    // Proprietățile tehnice.
    if (dirtyFields.model) {
      payload.model = values.model;
    }

    if (dirtyFields.series) {
      payload.series = values.series;
    }

    if (dirtyFields.config) {
      payload.config = values.config;
    }

    // Validăm și convertim prețul introdus în formular.
    if (dirtyFields.price) {
      const rawPrice = String(values.price ?? "").trim();

      const price = Number(rawPrice.replace(",", "."));

      if (!rawPrice || !Number.isFinite(price)) {
        setError("price", {
          type: "validate",
          message: "Introdu un preț valid.",
        });

        return;
      }

      payload.price = price;
    }

    // Observațiile echipamentului.
    if (dirtyFields.notes) {
      payload.notes = values.notes;
    }

    // Evităm cererile fără modificări.
    if (Object.keys(payload).length === 0) return;

    try {
      const updatedEquipment = await updateEquipment({
        id: equipment.id,
        payload,
      });

      // Valorile confirmate de server devin valorile inițiale.
      reset(getEquipmentFormValues(updatedEquipment));
    } catch {
      // Cache-ul rămâne nemodificat dacă salvarea eșuează.
      // Păstrăm modificările formularului pentru reîncercare.
    }
  });

  // Afișăm indicatorul de încărcare.
  if (isLoading) {
    return <Loader />;
  }

  // Gestionăm erorile de încărcare.
  if (isError && !unavailable) {
    return (
      <Box className="p-6">
        <Alert severity="error">
          Nu am putut încărca datele echipamentului.
        </Alert>
      </Box>
    );
  }

  // Gestionăm articolele inexistente sau inaccesibile.
  if (unavailable || !equipment) {
    return (
      <Box className="flex min-h-[calc(100vh-80px)] flex-col items-center justify-center gap-4 p-6">
        <Alert severity="warning">
          Echipamentul solicitat nu este disponibil.
        </Alert>

        <Button
          variant="outlined"
          startIcon={<ArrowBack />}
          onClick={() => router.back()}
        >
          Înapoi
        </Button>
      </Box>
    );
  }

  return (
    <Box className="min-h-[calc(100vh-80px)] bg-slate-100 p-4 md:p-6">
      <Box className="mx-auto w-full max-w-7xl">
        {/* Antetul și acțiunile echipamentului */}
        <EquipmentHeader
          equipment={equipment}
          editable={editable}
          isDirty={isDirty}
          isSubmitting={isSubmitting || isPending}
          onSave={handleSaveEquipment}
        />

        {/* Mesajul de eroare la salvare */}
        {isUpdateError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Modificările nu au putut fi salvate. Verifică informațiile și
            încearcă din nou.
          </Alert>
        )}

        {/* Secțiunile principale ale echipamentului */}
        <Paper
          elevation={0}
          className="overflow-hidden rounded-xl border border-slate-200"
        >
          {/* Identificare și proprietăți tehnice */}
          <EquipmentIdentification
            equipment={equipment}
            control={control}
            editable={editable && !isSubmitting}
          />

          <Divider />

          {/* Custodie și gestiune */}
          <EquipmentAllocation equipment={equipment} />

          <Divider />

          {/* Documente și informații comerciale */}
          <EquipmentPurchase
            equipment={equipment}
            control={control}
            editable={editable && !isSubmitting}
          />

          <Divider />

          {/* Observațiile echipamentului */}
          <EquipmentNotes
            control={control}
            editable={editable && !isSubmitting}
          />

          <Divider />

          {/* Documente, istoric operațional și modificări */}
          <EquipmentActivity key={equipment.id} equipment={equipment} />
        </Paper>

        {/* Informații despre crearea și actualizarea articolului */}
        <Box className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
          <Typography variant="caption" color="text.secondary">
            Creat de {equipment.creatorName || "—"}
            {equipment.createdAt &&
              ` · ${dayjs(equipment.createdAt).format("DD.MM.YYYY, HH:mm")}`}
          </Typography>

          <Typography variant="caption" color="text.secondary">
            Ultima actualizare:{" "}
            {equipment.updatedAt
              ? dayjs(equipment.updatedAt).format("DD.MM.YYYY, HH:mm")
              : "—"}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
