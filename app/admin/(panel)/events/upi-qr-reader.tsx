"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { upiIdPattern } from "@/lib/event-schema";
import { imageTypes, MAX_FILE_BYTES, shrinkImage } from "@/lib/files";
import { setPaymentQr } from "./actions";

/** A UPI payment QR holds a link like upi://pay?pa=name@bank&pn=Name. */
function upiIdIn(code: string) {
  if (!/^upi:\/\/pay\?/i.test(code)) return null;
  const query = new URLSearchParams(code.slice(code.indexOf("?") + 1));
  const upiId = query.get("pa")?.trim();
  return upiId && upiIdPattern.test(upiId) ? upiId : null;
}

/** The UPI ID in a picture of a UPI QR code, or "" if it holds none. */
async function readUpiId(file: File) {
  try {
    // Loaded on demand: it needs the browser.
    const { default: QrScanner } = await import("qr-scanner");
    const { data } = await QrScanner.scanImage(file, {
      returnDetailedScanResult: true,
    });
    return upiIdIn(data) ?? "";
  } catch {
    return "";
  }
}

/**
 * Takes the picture of the organizers' payment QR code: reads the UPI ID from
 * it, and keeps the picture for the ticket page once the event exists.
 */
export function UpiQrReader({
  eventId,
  image,
  onFound,
}: {
  /** Without one the picture is only read, not kept. */
  eventId?: string;
  /** File name of the kept picture, or "". */
  image?: string;
  onFound: (upiId: string) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);

  /** Keeps the picture, or removes it when file is null. Says if it worked. */
  async function keep(file: File | null) {
    let data: FormData | null = null;
    if (file) {
      // Big enough to scan, small enough to fit the limit.
      const picture = await shrinkImage(file, 1400);
      if (picture.size > MAX_FILE_BYTES) {
        toast.error("Choose an image up to 4 MB");
        return false;
      }
      data = new FormData();
      data.set("qr", picture);
    }
    const result = await setPaymentQr(eventId!, data);
    if (result.error) {
      toast.error(result.error);
      return false;
    }
    return true;
  }

  async function run(file: File | null) {
    setBusy(true);
    try {
      if (!file) {
        if (await keep(null)) toast.success("Image removed");
        return;
      }
      const upiId = await readUpiId(file);
      if (upiId) onFound(upiId);
      const kept = eventId ? await keep(file) : false;
      if (eventId && !kept) return;

      const saved = kept ? " Image saved." : "";
      if (upiId) {
        toast.success(`UPI ID found: ${upiId}.${saved}`);
      } else if (kept) {
        toast.warning(
          "Image saved, but no UPI ID could be read from it. Type the ID yourself.",
        );
      } else {
        toast.error("No UPI ID could be read from that picture");
      }
    } catch {
      toast.error("Could not save the image. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <FieldLabel htmlFor={id}>Your UPI QR image</FieldLabel>
      {image && (
        <Image
          src={`/payment-qr/${image}`}
          alt="Your UPI QR code"
          width={160}
          height={160}
          unoptimized
          className="h-auto w-40 rounded-2xl bg-white p-1.5"
        />
      )}
      <Input
        id={id}
        type="file"
        accept={imageTypes.join(",")}
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Emptied so that choosing the same file again still counts.
          e.target.value = "";
          if (file) run(file);
        }}
      />
      <FieldDescription>
        {busy
          ? "Working…"
          : eventId
            ? "Reads the UPI ID from the image, and shows the image on tickets that owe a fee. The image is saved as soon as you choose it. Save the event to keep the ID."
            : "Reads the UPI ID from the image. To keep the image itself, save the event, then choose it again."}
      </FieldDescription>
      {image && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={busy}
          onClick={() => run(null)}
        >
          Remove image
        </Button>
      )}
    </>
  );
}
