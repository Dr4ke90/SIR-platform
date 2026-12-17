"use client";

import { useState } from "react";
import axios from "axios";
import { useMutation } from "@tanstack/react-query";
import { Alert, Box, Button, Chip, LinearProgress, Stack, Typography } from "@mui/material";
import Modal from "@/shared/components/ui/Modal";
import type { SessionRow } from "../../types/session.type";
import { SESSION } from "../../constants/session.constants";
import { useUser } from "../contexts/AuthContext";

interface Selection {
  row: SessionRow;
  action: "one" | "all" | "others";
}

const date = (value: number) => new Date(value).toLocaleString("ro-RO", {
  dateStyle: "short", timeStyle: "short",
});

interface PanelProps {
  name: string;
  rows: SessionRow[];
  loading: boolean;
  onClose: () => void;
  refresh: () => Promise<unknown>;
}

export function SessionPanel({ name, rows, loading, onClose, refresh }: PanelProps) {
  const { user } = useUser();
  const [selection, select] = useState<Selection | null>(null);
  const own = rows[0]?.userId === user?.id;

  // Lista se reîncarcă după confirmarea revocării de către server.
  const revoke = useMutation({
    mutationFn: ({ action, row }: Selection) => axios.delete("/api/sessions", {
      data: { action, userId: row.userId, sid: row.sid },
    }),
    onSuccess: async () => {
      select(null);
      await refresh();
    },
  });
  const close = () => { if (!revoke.isPending) { select(null); revoke.reset(); } };

  return (
    <>
      <Modal.Window
        open
        title={`Sesiuni · ${name}`}
        onClose={selection ? undefined : onClose}
        actions={<>
          {rows.length > 1 && (
            <Button color="error" onClick={() => select({ row: rows[0], action: own ? "others" : "all" })}>
              {own ? "Deconectează celelalte sesiuni" : "Deconectează toate sesiunile"}
            </Button>
          )}
          <Button onClick={() => refresh()}>Actualizează</Button>
          <Button onClick={onClose}>Închide</Button>
        </>}
      >
        {loading && <LinearProgress />}
        {!rows.length && <Alert severity="info">Nu există sesiuni active.</Alert>}
        {rows.map((row) => (
          <Stack key={row.sid} direction={{ xs: "column", sm: "row" }} justifyContent="space-between"
            alignItems={{ sm: "center" }} sx={{ py: 1, borderBottom: 1, borderColor: "divider" }}>
            <Box>
              <Typography fontWeight={600}>{row.device}</Typography>
              <Typography variant="body2">Conectare {date(row.createdAt)} · Ultima activitate {date(row.lastActivityAt)}</Typography>
              <Typography variant="body2" color="text.secondary">
                Expiră fără activitate la {date(Math.min(row.expiresAt, row.lastActivityAt + SESSION.idle))}
              </Typography>
            </Box>
            {row.current ? <Chip label="Sesiunea curentă" color="success" variant="outlined" /> :
              <Button color="error" onClick={() => select({ row, action: "one" })}>Deconectează</Button>}
          </Stack>
        ))}
      </Modal.Window>
      <Modal.Window
        open={!!selection}
        title="Confirmi deconectarea?"
        onClose={revoke.isPending ? undefined : close}
        actions={<>
          <Button disabled={revoke.isPending} onClick={close}>Anulează</Button>
          <Button color="error" disabled={revoke.isPending} onClick={() => selection && revoke.mutate(selection)}>Deconectează</Button>
        </>}
      >
        {selection?.action === "one" ? selection.row.device :
          selection?.action === "others" ? "Celelalte sesiuni" : "Toate sesiunile"} · {selection?.row.name}
        <Typography>Modificările nesalvate se pot pierde.</Typography>
        {revoke.isError && <Alert severity="error">Revocarea a eșuat. Reîncearcă.</Alert>}
      </Modal.Window>
    </>
  );
}
