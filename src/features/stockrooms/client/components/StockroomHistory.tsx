import { Alert, Button, Typography } from "@mui/material";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useUsers } from "@/features/users/client/hooks/useUsers";
import { useStockroomHistory } from "../hooks/useStockroomHistory";

export default function StockroomHistory({id}:{id:string}) {
  const {data:history,isError} = useStockroomHistory(id);
  const {data:employees} = useEmployees();
  const {data:users} = useUsers();
  const name = (key:string)=>employees?.find(x=>x.id===key)?.name ?? key;
  if (isError) return <Alert severity="error">Istoricul nu a putut fi încărcat.</Alert>;
  return <section>
    <Typography variant="h6">Istoric</Typography>
    {history?.map((event,index)=><div key={index} className="border-b py-3">
      {new Date(event.at).toLocaleString("ro-RO")} · {event.previous && name(event.previous)+" → "}
      {name(event.manager)} · {event.reason} · Operator {users?.find(x=>x.id===event.actor)?.name ?? event.actor}
      {event.previous && event.previous!==event.manager &&
        <Button href={"/api/stockrooms/"+encodeURIComponent(id)+"/document?index="+index}>Proces-verbal</Button>}
    </div>).reverse()}
  </section>;
}
