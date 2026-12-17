"use client";

import { useState } from "react";
import { Alert, Button, Snackbar } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { PermissionsEditor } from "@/features/permissions/client/PermissionsEditor";
import { usePermissionCatalog } from "@/features/permissions/client/usePermissionCatalog";

export default function PermissionsPage() {
  const catalog = usePermissionCatalog();
  const [notice, notify] = useState("");
  const [revision, reset] = useState(0);

  if (catalog.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => catalog.refetch()}>Reîncearcă</Button>}
      >
        Pachetele de permisiuni nu au putut fi încărcate.
      </Alert>
    );
  if (catalog.isPending) return <Loader />;

  return (
    <>
      <PermissionsEditor
        key={revision}
        catalog={catalog.data}
        close={(message) => {
          if (message) {
            notify(message);
            reset((value) => value + 1);
            void catalog.refetch();
          }
        }}
      />
      <Snackbar
        open={!!notice}
        message={notice}
        autoHideDuration={4500}
        onClose={() => notify("")}
      />
    </>
  );
}
