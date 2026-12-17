"use client";

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import Modal from "@/shared/components/ui/Modal";
import { Button } from "@mui/material";
import { SESSION } from "../../constants/session.constants";
import type { SessionStatus } from "../../types/session.type";

export function SessionMonitor({ userId, logout, rights }: { userId: string; logout: () => void; rights: string[] }) {
  const continueSession = useRef<() => void>(() => {});
  const cache = useQueryClient();
  const [warning, setWarning] = useState<{ absolute: boolean; seconds: number } | null>(null);

  useEffect(() => {
    let stopped = false;
    let busy = false;
    let active = false;
    let nextWrite = 0;
    let nextPoll = 0;
    let deadline = Infinity;
    let absolute = false;
    let warned = false;

    // Curățăm inclusiv memoria routerului la schimbarea contului sau expirare.
    function expire() {
      if (stopped) return;
      stopped = true;
      cache.clear();
      window.location.replace("/login?expired=1");
    }

    async function check(extend = false) {
      if (busy || stopped) return;
      busy = true;
      nextPoll = Date.now() + SESSION.poll;
      try {
        const { data } = await axios.request<SessionStatus & { userId: string }>({
          method: extend ? "POST" : "GET", url: "/api/sessions/status", timeout: 10000,
        });
        if (stopped) return;
        if (data.userId !== userId) return expire();
        // După o modificare de drepturi eliminăm inclusiv datele din cache-ul paginii.
        if (data.rights.join() !== rights.join()) {
          stopped = true;
          cache.clear();
          window.location.replace("/");
          return;
        }
        absolute = data.expiresAt <= data.idleUntil;
        deadline = Date.now() + Math.min(data.idleUntil, data.expiresAt) - data.now;
        if (extend) {
          active = false;
          nextWrite = Date.now() + SESSION.heartbeat;
        }
        if (deadline - Date.now() > SESSION.warning) setWarning(null);
      } catch {
        // Problemele tranzitorii de rețea nu sunt răspunsuri de autentificare.
        if (deadline <= Date.now()) expire();
        nextPoll = Date.now() + 10000;
      } finally {
        busy = false;
      }
    }

    // Reacționăm la 401 de pe API-ul local, fără a intercepta erorile formularului de login.
    const interceptor = axios.interceptors.response.use(undefined, (error) => {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        const url = new URL(error.config?.url ?? "", location.origin);
        if (url.origin === location.origin && url.pathname.startsWith("/api/") && url.pathname !== "/api/login") expire();
      }
      return Promise.reject(error);
    });
    function tick() {
      const now = Date.now();
      // O altă filă poate să fi prelungit sesiunea între verificări.
      if (deadline <= now) {
        if (!busy) void check();
        return;
      }
      if (deadline - now <= SESSION.warning && !absolute) {
        setWarning({ absolute, seconds: Math.ceil((deadline - now) / 1000) });
      }
      if (absolute && !warned && deadline - now <= SESSION.warning) {
        warned = true;
        setWarning({ absolute, seconds: Math.ceil((deadline - now) / 1000) });
      }
      if (active && now >= nextWrite) void check(true);
      else if (now >= nextPoll) void check();
    }
    function activity() {
      if (deadline - Date.now() > SESSION.warning) active = true;
    }
    function resume() { void check(); }
    continueSession.current = () => { active = true; nextWrite = 0; void check(true); };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"];
    events.forEach((event) => window.addEventListener(event, activity));
    window.addEventListener("focus", resume);
    const timer = window.setInterval(tick, 1000);
    void check();
    return () => {
      stopped = true;
      clearInterval(timer);
      events.forEach((event) => window.removeEventListener(event, activity));
      window.removeEventListener("focus", resume);
      axios.interceptors.response.eject(interceptor);
    };
  }, [cache, userId, rights]);

  return (
    <Modal.Window
      open={!!warning}
      title={warning?.absolute ? "Sesiunea expiră în curând" : `Sesiunea expiră în ${warning?.seconds} secunde`}
      actions={<>
        <Button onClick={logout}>Deconectare</Button>
        {warning?.absolute
          ? <Button onClick={() => setWarning(null)}>Am înțeles</Button>
          : <Button onClick={() => continueSession.current()}>Continuă sesiunea</Button>}
      </>}
    >
      {warning?.absolute
        ? "Te apropii de limita de 12 ore. Salvează modificările și autentifică-te din nou."
        : "Vrei să continui sesiunea?"}
    </Modal.Window>
  );
}
