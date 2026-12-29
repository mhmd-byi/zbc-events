"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { upiIdPattern } from "@/lib/event-schema";
import { imageTypes } from "@/lib/files";

/** A UPI payment QR holds a link like upi://pay?pa=name@bank&pn=Name. */
function upiIdIn(code: string) {
  if (!/^upi:\/\/pay\?/i.test(code)) return null;
  const query = new URLSearchParams(code.slice(code.indexOf("?") + 1));
  const upiId = query.get("pa")?.trim();
  return upiId && upiIdPattern.test(upiId) ? upiId : null;
}

/** Reads the UPI ID out of a picture of a UPI QR code. */
export function UpiQrReader({ onFound }: { onFound: (upiId: string) => void }) {
  const id = useId();
  const [reading, setReading] = useState(false);

  async function read(file: File) {
    setReading(true);
    try {
      // Loaded on demand: it needs the browser.
      const { default: QrScanner } = await import("qr-scanner");
      const { data } = await QrScanner.scanImage(file, {
        returnDetailedScanResult: true,
      });
      const upiId = upiIdIn(data);
      if (!upiId) {
        return void toast.error("That QR code is not a UPI payment code");
      }
      onFound(upiId);
      toast.success(`UPI ID found: ${upiId}`);
    } catch {
      toast.error("No QR code found. Try a clearer or closer picture.");
    } finally {
      setReading(false);
    }
  }

  return (
    <>
      <FieldLabel htmlFor={id}>Or read it from a UPI QR image</FieldLabel>
      <Input
        id={id}
        type="file"
        accept={imageTypes.join(",")}
        disabled={reading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Emptied so that choosing the same file again still counts.
          e.target.value = "";
          if (file) read(file);
        }}
      />
      <FieldDescription>
        {reading
          ? "Reading…"
          : "The image is read in your browser and not saved. Save the event to keep the ID."}
      </FieldDescription>
    </>
  );
}
