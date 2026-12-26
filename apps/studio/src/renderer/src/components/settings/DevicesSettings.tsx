import { ConnectedDevicesCard } from "./ConnectedDevicesCard";
import { PhonePairingCard } from "./PhonePairingCard";

export function DevicesSettings() {
  return (
    <div className="space-y-4">
      <PhonePairingCard />
      <ConnectedDevicesCard />
    </div>
  );
}
