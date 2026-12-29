import Image from "next/image";
import QRCode from "qrcode";
import { buttonVariants } from "@/components/ui/button";
import { PaymentForm } from "./payment-form";

/** How to pay the fee by UPI, and where to say it has been paid. */
export async function Payment({
  code,
  amount,
  upiId,
  paymentQr,
  note,
  paymentRef,
  sentScreenshot,
}: {
  code: string;
  amount: number;
  upiId: string;
  /** File name of the organizers' own QR image, or "". */
  paymentQr: string;
  note: string;
  paymentRef: string;
  sentScreenshot: boolean;
}) {
  if (sentScreenshot || paymentRef) {
    return (
      <>
        <p>
          {sentScreenshot ? "You sent a screenshot of your payment" : "You sent"}
          {paymentRef && (
            <>
              {sentScreenshot ? " and reference number " : " reference number "}
              <strong>{paymentRef}</strong>
            </>
          )}
          .
        </p>
        <details className="w-full">
          <summary className="cursor-pointer text-primary">
            Sent the wrong one? Send it again
          </summary>
          <div className="pt-3">
            <PaymentForm code={code} />
          </div>
        </details>
      </>
    );
  }

  // The UPI ID was validated when the event was saved, so it needs no encoding,
  // which some payment apps do not undo.
  const link = `upi://pay?pa=${upiId}&pn=ZBC%20Events&am=${amount}&cu=INR&tn=${encodeURIComponent(note.slice(0, 50))}`;
  const qr = await QRCode.toDataURL(link, { width: 512, margin: 4 });

  return (
    <>
      <p className="text-2xl font-semibold">₹{amount}</p>
      <Image
        src={qr}
        alt="UPI payment QR code"
        width={224}
        height={224}
        unoptimized
        className="rounded-2xl bg-white p-1.5"
      />
      <p className="break-all">
        UPI ID: <strong>{upiId}</strong>
      </p>
      <a href={link} className={buttonVariants({ variant: "outline" })}>
        Pay with a UPI app on this phone
      </a>
      {paymentQr && (
        <>
          <p className="text-muted-foreground">
            Or scan the organizers&apos; own QR code. It does not fill in the
            amount, so pay ₹{amount}.
          </p>
          <Image
            src={`/payment-qr/${paymentQr}`}
            alt="Payment QR code from the organizers"
            width={224}
            height={224}
            unoptimized
            className="h-auto w-56 rounded-2xl bg-white p-1.5"
          />
        </>
      )}
      <PaymentForm code={code} />
    </>
  );
}
