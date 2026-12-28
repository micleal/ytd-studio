import type { ComponentProps } from "react";

import { QRCodeSVG } from "qrdx";

import { cn } from "../lib/utils";

export interface QrCodeProps extends Omit<
  ComponentProps<typeof QRCodeSVG>,
  "value"
> {
  value: string;
  label?: string;
}

export function QrCode({ value, label, className, ...props }: QrCodeProps) {
  return (
    <div
      aria-label={label ?? `QR code: ${value}`}
      className={cn("overflow-hidden rounded-[10px]", className)}
      role="img"
    >
      <QRCodeSVG {...props} value={value} />
    </div>
  );
}
