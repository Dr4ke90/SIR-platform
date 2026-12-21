import { useDepartments } from "@/features/departments/client/hooks/useDepartments";
import { useLocations } from "@/features/locations/client/hooks/useLocations";
import { Checkbox, FormControlLabel, Stack, Alert } from "@mui/material";
import { useFormContext, useWatch } from "react-hook-form";
import { usePathname } from "next/navigation";
import { paths } from "@/config/navigation/navigation.config";
import { useProjects } from "@/features/projects/client/hooks/useProjects";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";
import Select from "@/shared/components/ui/ControlledAutocomplete";
import Field from "@/shared/components/ui/ControlledTextField";
import type { HandoverSheet } from "../../../types/handoverSheet.type";

export default function HandoverRecipientForm() {
  const {data:projects} = useProjects();
  const {data:employees} = useEmployees();
  const {data} = useStockrooms();
  const {data:departments} = useDepartments();
  const {data:locations} = useLocations();
  const {control,setValue} = useFormContext<HandoverSheet>();
  const values = useWatch({control});
  const returning = usePathname() === paths.returns;
  const rooms = data?.filter(x=>x.authorized) ?? [];
  const room = rooms.find(x=>x.id===values.stockroomId);
  const employee = employees?.find(e=>e.id===values.recipientPersonId);
  const defects = values.defects ?? [];
  return <Stack spacing={1} className="mb-3">
    {!rooms.length && <Alert severity="info">Nu există gestiuni autorizate disponibile.</Alert>}
    <Select required name="stockroomId" label={returning?"Gestiune destinație":"Gestiune sursă"} control={control} options={rooms} optionLabel="name"/>
    {room && <small>{returning?"Primește":"Predă"} · {employees?.find(e=>e.id===room.managerId)?.name ?? room.managerId}</small>}
    {!returning && <Select required name="recipientPersonId" label="Primitor" control={control} optionLabel="name"
      options={employees?.filter(e=>e.id!=="E0000" && e.status?.toLowerCase()!=="inactiv") ?? []}/>}
    <Select required name="projectId" label="Proiect" control={control} optionLabel="name"
      options={projects?.filter(p=>returning || employee?.projects?.includes(p.id)) ?? []}/>
    {!returning && <>
      <Select required name="departmentId" label="Departament" control={control} options={departments ?? []} optionLabel="name"/>
      <Select required name="locationId" label="Locație" control={control} options={locations ?? []} optionLabel="name"/>
    </>}
    {returning && values.eqList?.map(id=><FormControlLabel key={id} label={id+" defect"}
      control={<Checkbox checked={defects.includes(id)} onChange={(_,checked)=>setValue("defects",
        checked ? [...defects,id] : defects.filter(x=>x!==id))}/>}/>)}
    {returning && defects.length>0 && <Field name="reason" label="Explicația defectelor" control={control} required multiline/>}
  </Stack>;
}
