"use client";

import Image from "next/image";
import { useId, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  imageTypes,
  MAX_FILE_BYTES,
  shrinkImage,
} from "@/lib/files";
import { setBanner } from "../actions";

export function BannerField({
  eventId,
  banner,
}: {
  eventId: string;
  banner: string;
}) {
  const id = useId();
  const [pending, startTransition] = useTransition();

  function save(chosen: File | null) {
    startTransition(async () => {
      try {
        let data: FormData | null = null;
        if (chosen) {
          const file = await shrinkImage(chosen, 1600);
          if (file.size > MAX_FILE_BYTES) {
            return void toast.error("Choose an image up to 4 MB");
          }
          data = new FormData();
          data.set("banner", file);
        }
        const result = await setBanner(eventId, data);
        if (result.error) return void toast.error(result.error);
        toast.success(chosen ? "Banner saved" : "Banner removed");
      } catch {
        toast.error("Could not save the banner. Please retry.");
      }
    });
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>Banner image (optional)</FieldLabel>
      {banner && (
        <Image
          src={`/banners/${banner}`}
          alt="Current banner"
          width={1600}
          height={900}
          unoptimized
          className="h-auto w-full rounded-lg"
        />
      )}
      <Input
        id={id}
        type="file"
        accept={imageTypes.join(",")}
        disabled={pending}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Emptied so that choosing the same file again still counts.
          e.target.value = "";
          if (file) save(file);
        }}
      />
      <FieldDescription>
        {pending ? "Saving…" : "Saved as soon as you choose it."}
      </FieldDescription>
      {banner && (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={pending}
          onClick={() => save(null)}
        >
          Remove banner
        </Button>
      )}
    </Field>
  );
}
