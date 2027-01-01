"use client";

import { Stack } from "@mui/material";
import { useFormContext, useWatch } from "react-hook-form";

import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import { useEffect } from "react";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useProjects } from "@/features/projects/client/hooks/useProjects";
import { useDepartments } from "@/features/departments/client/hooks/useDepartments";
import { useLocations } from "@/features/locations/client/hooks/useLocations";

import type { MovementFormValues } from "@/features/movements/types/movementForm.type";
import type { MovementPartyConfig } from "@/features/movements/types/movementFormConfig.type";

interface MovementEmployeeFieldsProps {
  party: "source" | "destination";
  config: MovementPartyConfig;
}

const MovementEmployeeFields = ({
  party,
  config,
}: Readonly<MovementEmployeeFieldsProps>) => {
  const {
    control,
    setValue,
    formState: { isSubmitting },
  } = useFormContext<MovementFormValues>();

  // Preluăm datele necesare selectoarelor.
  const { data: employees, isLoading: loadingEmployees } = useEmployees();

  const { data: projects, isLoading: loadingProjects } = useProjects();

  const { data: departments, isLoading: loadingDepartments } = useDepartments();

  const { data: locations, isLoading: loadingLocations } = useLocations();

  // Urmărim tipul operațiunii selectate.
  const movementType = useWatch({
    control,
    name: "type",
  });

  // Urmărim angajatul selectat.
  const selectedEmployeeId = useWatch({
    control,
    name: `${party}.employeeId` as const,
  });

  // Urmărim proiectul selectat.
  const selectedProjectId = useWatch({
    control,
    name: `${party}.projectId` as const,
  });

  // Identificăm angajatul și proiectele asociate acestuia.
  const selectedEmployee = employees?.find(
    (employee) => employee.id === selectedEmployeeId,
  );

  // Aplicăm filtrarea după angajat exclusiv la predare.
  const isHandoverRecipient =
    movementType === "handover" && party === "destination";

  // Identificăm participantul opus.
  const oppositeParty = party === "source" ? "destination" : "source";

  const oppositeEmployeeId = useWatch({
    control,
    name: `${oppositeParty}.employeeId` as const,
  });

  // Verificăm dacă operațiunea necesită angajați diferiți.
  const requiresDifferentEmployees =
    movementType === "employeeTransfer" ||
    movementType === "responsibilityTransfer";

  // Filtrăm angajații în funcție de rolul lor în operațiune.
  const availableEmployees =
    employees?.filter((employee) => {
      // Excludem rezerva fictivă.
      if (employee.id === "E0000") return false;

      // Normalizăm statusul angajatului.
      const isActive = employee.status?.trim().toLowerCase() === "activ";

      // La predare, ambii participanți trebuie să fie activi.
      // La retur permitem și angajații inactivi care
      // trebuie să restituie echipamentele existente.
      if (
        !isActive &&
        (party === "destination" || movementType === "handover")
      ) {
        return false;
      }

      // Evităm transferul către același angajat.
      if (requiresDifferentEmployees && employee.id === oppositeEmployeeId) {
        return false;
      }

      return true;
    }) ?? [];

  // Eliminăm proiectul dacă acesta nu mai aparține
  // primitorului selectat sau nu mai este activ.
  useEffect(() => {
    if (!isHandoverRecipient || !selectedProjectId || !employees || !projects) {
      return;
    }

    const isValidProject = projects.some(
      (project) =>
        project.id === selectedProjectId &&
        project.status?.toLowerCase() === "activ" &&
        selectedEmployee?.projects?.includes(project.id),
    );

    if (!isValidProject) {
      setValue("destination.projectId", "", {
        shouldDirty: true,
        shouldValidate: false,
      });
    }
  }, [
    isHandoverRecipient,
    selectedProjectId,
    selectedEmployee,
    employees,
    projects,
    setValue,
  ]);

  // Filtrăm proiectele în funcție de operațiunea selectată.
  const availableProjects =
    projects?.filter((project) => {
      // La predare permitem doar proiectele active
      // asociate angajatului selectat.
      if (isHandoverRecipient) {
        return (
          project.status?.toLowerCase() === "activ" &&
          selectedEmployee?.projects?.includes(project.id)
        );
      }

      // Păstrăm comportamentul celorlalte operațiuni.
      return party === "source" || project.status?.toLowerCase() === "activ";
    }) ?? [];

  // Preluăm configurația câmpurilor participantului.
  const { fields } = config;

  return (
    <Stack spacing={2}>
      {/* Selectarea angajatului */}
      {fields.employeeId.mode === "editable" && (
        <ControlledAutocomplete
          name={`${party}.employeeId`}
          label={fields.employeeId.label}
          control={control}
          options={availableEmployees}
          optionLabel="name"
          required={fields.employeeId.required}
          requiredText="Selectează un angajat."
          disabled={loadingEmployees || isSubmitting}
        />
      )}

      {/* Selectarea proiectului */}
      {fields.projectId.mode === "editable" && (
        <ControlledAutocomplete
          name={`${party}.projectId`}
          label={fields.projectId.label}
          control={control}
          options={availableProjects}
          optionLabel="name"
          required={fields.projectId.required}
          requiredText="Selectează un proiect."
          disabled={
            loadingProjects ||
            isSubmitting ||
            (isHandoverRecipient && !selectedEmployeeId)
          }
        />
      )}

      {/* Selectarea departamentului */}
      {fields.departmentId.mode === "editable" && (
        <ControlledAutocomplete
          name={`${party}.departmentId`}
          label={fields.departmentId.label}
          control={control}
          options={departments ?? []}
          optionLabel="name"
          required={fields.departmentId.required}
          requiredText="Selectează un departament."
          disabled={loadingDepartments || isSubmitting}
        />
      )}

      {/* Selectarea locației */}
      {fields.locationId.mode === "editable" && (
        <ControlledAutocomplete
          name={`${party}.locationId`}
          label={fields.locationId.label}
          control={control}
          options={locations ?? []}
          optionLabel="name"
          required={fields.locationId.required}
          requiredText="Selectează o locație."
          disabled={loadingLocations || isSubmitting}
        />
      )}
    </Stack>
  );
};

export default MovementEmployeeFields;
