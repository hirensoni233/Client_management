"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

const IDLE_MS = 30 * 60 * 1000;
const WARNING_MS = 60 * 1000;

export function SessionTimeout() {
  const [showWarning, setShowWarning] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(60);
  const router = useRouter();

  useEffect(() => {
    let idleTimer = 0;
    let logoutTimer = 0;

    const activityEvents = ["mousemove", "keydown", "scroll", "click", "touchstart"];

    const resetTimers = () => {
      setShowWarning(false);
      if (idleTimer) window.clearTimeout(idleTimer);
      if (logoutTimer) window.clearTimeout(logoutTimer);

      idleTimer = window.setTimeout(() => {
        setShowWarning(true);
        const until = Date.now() + WARNING_MS;
        setDeadline(until);

        logoutTimer = window.setTimeout(async () => {
          const supabase = createClient();
          await supabase.auth.signOut();
          router.push("/login");
        }, WARNING_MS);
      }, IDLE_MS - WARNING_MS);
    };

    (window as unknown as { __sessionReset?: () => void }).__sessionReset = resetTimers;
    activityEvents.forEach((event) => document.addEventListener(event, resetTimers));
    resetTimers();

    return () => {
      activityEvents.forEach((event) => document.removeEventListener(event, resetTimers));
      if (idleTimer) window.clearTimeout(idleTimer);
      if (logoutTimer) window.clearTimeout(logoutTimer);
      delete (window as unknown as { __sessionReset?: () => void }).__sessionReset;
    };
  }, [router]);

  useEffect(() => {
    if (!showWarning || !deadline) return;

    const interval = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
    }, 500);

    return () => window.clearInterval(interval);
  }, [showWarning, deadline]);

  if (!showWarning) return null;

  return (
    <Modal open={showWarning} title="Session expiring" onClose={() => undefined}>
      <p className="text-sm text-muted">
        You have been inactive. For security, you will be logged out in {remaining} seconds.
      </p>
      <div className="mt-4 flex justify-end">
        <Button
          onClick={() => {
            (window as unknown as { __sessionReset?: () => void }).__sessionReset?.();
            setShowWarning(false);
          }}
        >
          Continue Session
        </Button>
      </div>
    </Modal>
  );
}
