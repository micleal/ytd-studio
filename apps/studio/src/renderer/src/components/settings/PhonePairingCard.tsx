import { useEffect, useState } from "react";

import { Check, Copy, Smartphone } from "lucide-react";

import { Button } from "@ytd/ui/components/button";
import { QrCode } from "@ytd/ui/components/qr-code";

type PairingInfo = { host: string; port: number; token: string };

export function PhonePairingCard() {
  const [pairing, setPairing] = useState<PairingInfo | null>(null);
  const [serverRunning, setServerRunning] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const refresh = async () => {
      const status = await window.api.getRemoteServerStatus();
      setServerRunning(status.running);
      if (!status.running) {
        setPairing(null);
        return;
      }
      try {
        setPairing(await window.api.getRemotePairing());
      } catch {
        setPairing(null);
      }
    };
    void refresh();
    const unsubscribe = window.api.onRemoteServerStatus((status) => {
      setServerRunning(status.running);
      if (!status.running) setPairing(null);
      else void refresh();
    });
    return unsubscribe;
  }, []);

  const payload = pairing
    ? JSON.stringify({
        type: "ytd-studio-pairing",
        version: 1,
        baseUrl: `http://${pairing.host}:${pairing.port}`,
        token: pairing.token,
      })
    : "";

  const copyPairing = async () => {
    if (!payload) return;
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      className="bg-muted/20 space-y-3 rounded-lg border p-4"
      aria-labelledby="phone-pairing-title"
    >
      <div className="flex items-center gap-2">
        <Smartphone className="text-muted-foreground h-4 w-4" />
        <h3 id="phone-pairing-title" className="text-sm font-medium">
          Connect your phone
        </h3>
      </div>
      <p className="text-muted-foreground text-xs" role="status">
        Remote server:{" "}
        <span
          className={
            serverRunning
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-destructive"
          }
        >
          {serverRunning === null
            ? "Checking…"
            : serverRunning
              ? "Running"
              : "Unavailable"}
        </span>
      </p>
      {pairing ? (
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
          <QrCode
            value={payload}
            size={156}
            level="M"
            margin={1}
            className="bg-white p-3"
          />
          <div className="text-muted-foreground min-w-0 flex-1 space-y-2 text-xs">
            <p>
              Scan this code in the YTD Studio Android app. Both devices need to
              be on the same network.
            </p>
            <p className="text-foreground font-mono break-all">
              http://{pairing.host}:{pairing.port}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyPairing()}
            >
              {copied ? (
                <Check className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Copy className="mr-1.5 h-3.5 w-3.5" />
              )}
              {copied ? "Pairing data copied" : "Copy pairing data"}
            </Button>
            <p className="text-[11px]">
              The code includes a private access token. Only scan it with your
              own app.
            </p>
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground text-xs">
          The local connection server is not available.
        </p>
      )}
    </section>
  );
}
