"use client";

import { Avatar, Box, Button, TextField, Typography } from "@mui/material";
import { useLoginCountdown } from "../../hooks/useLoginCountdown";
import NewPasswordFields from "@/shared/components/ui/NewPasswordFields";
import { validatePasswordPolicy } from "@/features/auth/utils/passwordPolicy";
import axios from "axios";
import { useState } from "react";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { PASSWORD_POLICY_MESSAGE } from "@/features/auth/constants/password.constants";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";

const LoginForm = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [change, setChange] = useState(false);
  const countdown = useLoginCountdown();
  const { login, isLoginLoading } = useUser();

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (countdown.blocked || isLoginLoading) return;
    setError(null);
    try {
      // Nu obținem sesiune cât timp parola temporară nu a fost înlocuită.
      const fields = new FormData(e.currentTarget);
      const newPassword = change
        ? String(fields.get("newPassword") ?? "")
        : undefined;
      if (change) {
        const problem = validatePasswordPolicy(newPassword);
        if (problem) return setError(problem);
        if (newPassword !== fields.get("confirm"))
          return setError("Parolele nu coincid.");
      }
      await login({ username, password, newPassword });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 428) {
        setChange(true);
        return;
      }
      if (
        change &&
        axios.isAxiosError(error) &&
        error.response?.status === 400
      ) {
        setError("Alege o parolă validă, diferită de cea temporară.");
        return;
      }
      // Serverul stabilește durata blocării, inclusiv după reîncărcarea paginii.
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        const seconds = Number(error.response.headers["retry-after"]);
        countdown.start(
          Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 1,
        );
        setPassword("");
        return;
      }
      setError(
        axios.isAxiosError(error) && error.response?.status === 401
          ? "Utilizator sau parolă incorectă."
          : "Autentificarea nu a reușit. Încearcă din nou.",
      );
    }
  };

  return (
    <Box className="flex flex-col items-center w-[400px]">
      <Avatar sx={{ m: 1, bgcolor: "secondary.main" }}>
        <LockOutlinedIcon />
      </Avatar>
      <Typography component="h1" variant="h5">
        {change ? "Schimbă parola temporară" : "Autentificare"}
      </Typography>
      <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1 }}>
        <TextField
          margin="normal"
          required
          fullWidth
          label="Utilizator"
          autoComplete="username"
          onChange={(e) => {
            setUsername(e.target.value);
            setChange(false);
          }}
          value={username}
        />
        <TextField
          margin="normal"
          required
          fullWidth
          label="Parolă"
          autoComplete="current-password"
          type="password"
          onChange={(e) => setPassword(e.target.value)}
          value={password}
        />

        {change && (
          <NewPasswordFields
            passwordName="newPassword"
            confirmationName="confirm"
            helperText={PASSWORD_POLICY_MESSAGE}
          />
        )}
        {countdown.blocked && (
          <Typography role="status" color="error">
            Prea multe încercări. Reîncearcă în {countdown.label}.
          </Typography>
        )}
        {error && (
          <Typography role="alert" color="error">
            {error}
          </Typography>
        )}

        <Button
          type="submit"
          disabled={
            countdown.blocked || isLoginLoading || !username.trim() || !password
          }
          fullWidth
          variant="contained"
          sx={{ mt: 2, mb: 2 }}
        >
          {countdown.blocked
            ? `Conectare (${countdown.label})`
            : isLoginLoading
              ? "Se verifică…"
              : change
                ? "Schimbă parola și conectează-te"
                : "Conectare"}
        </Button>
      </Box>
    </Box>
  );
};

export default LoginForm;
