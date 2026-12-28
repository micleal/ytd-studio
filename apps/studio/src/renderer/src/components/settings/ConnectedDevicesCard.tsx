import { useEffect, useState } from "react";

import { Smartphone, Wifi, WifiOff } from "lucide-react";

import { Button } from "@ytd/ui/components/button";

type RemoteDevice = Awaited<
  ReturnType<typeof window.api.getRemoteDevices>
>[number];

function seenLabel(lastSeenAt: number): string {
  const seconds = Math.max(0, Math.floor((Date.now() - lastSeenAt) / 1000));
  return seconds < 5 ? "Just now" : `Seen ${seconds}s ago`;
}

export function ConnectedDevicesCard() {
  const [devices, setDevices] = useState<RemoteDevice[]>([]);
  const [revoking, setRevoking] = useState(false);

  const refresh = async () => {
    const current = await window.api.getRemoteDevices().catch(() => []);
    setDevices(current);
  };

  useEffect(() => {
    let active = true;
    const refreshDevices = async () => {
      const current = await window.api.getRemoteDevices().catch(() => []);
      if (active) setDevices(current);
    };
    void refreshDevices();
    const timer = window.setInterval(() => void refreshDevices(), 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <section
      className="space-y-3 rounded-lg border p-4"
      aria-labelledby="connected-devices-title"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 id="connected-devices-title" className="text-sm font-medium">
            Connected devices
          </h3>
          <p className="text-muted-foreground text-xs">
            Devices that recently used the Studio remote server.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refresh()}
        >
          Refresh
        </Button>
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={revoking || devices.length === 0}
          onClick={async () => {
            setRevoking(true);
            try {
              await window.api.revokeAllRemoteDevices();
              await refresh();
            } finally {
              setRevoking(false);
            }
          }}
        >
          Revoke all devices
        </Button>
      </div>
      {devices.length ? (
        <ul className="divide-y rounded-md border">
          {devices.map((device) => (
            <li key={device.id} className="flex items-center gap-3 p-3">
              <Smartphone className="text-muted-foreground size-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{device.name}</p>
                <p className="text-muted-foreground truncate font-mono text-xs">
                  {device.address}
                </p>
              </div>
              <div className="text-muted-foreground flex shrink-0 items-center gap-1.5 text-xs">
                {device.connected ? (
                  <Wifi className="size-3.5 text-emerald-500" />
                ) : (
                  <WifiOff className="size-3.5" />
                )}
                {device.connected ? "Connected" : seenLabel(device.lastSeenAt)}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={revoking}
                onClick={async () => {
                  setRevoking(true);
                  try {
                    await window.api.revokeRemoteDevice(device.id);
                    await refresh();
                  } finally {
                    setRevoking(false);
                  }
                }}
              >
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-xs">
          No phones have connected yet. Pair a device using the QR code above.
        </p>
      )}
    </section>
  );
}
