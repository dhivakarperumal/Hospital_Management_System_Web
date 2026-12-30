import { useRef } from "react";
import Barcode from "react-barcode";
import { Download, Printer } from "lucide-react";
import { toast } from "react-hot-toast";

export default function PatientBarcode({ value, patientName }) {
  const barcodeRef = useRef(null);

  const downloadBarcode = () => {
    const svg = barcodeRef.current?.querySelector("svg");
    if (!svg) {
      toast.error("The barcode is not ready to download.");
      return;
    }

    const downloadableSvg = svg.cloneNode(true);
    downloadableSvg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const content = new XMLSerializer().serializeToString(downloadableSvg);
    const file = new Blob([content], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${value}-barcode.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      <div ref={barcodeRef} className="patient-barcode-print-target mx-auto inline-flex max-w-full flex-col items-center rounded-xl border border-slate-200 bg-white px-5 py-4 text-center">
        {patientName && (
          <p className="patient-barcode-print-name mb-1 max-w-full truncate text-sm font-bold text-slate-900">
            {patientName}
          </p>
        )}
        <Barcode
          value={value}
          format="CODE128"
          width={2}
          height={72}
          displayValue
          font="monospace"
          fontSize={16}
          margin={8}
          background="#FFFFFF"
          lineColor="#000000"
        />
      </div>

      <div className="no-print flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="superadmin-action-pill inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition"
        >
          <Printer size={15} aria-hidden="true" /> Print Barcode
        </button>
        <button
          type="button"
          onClick={downloadBarcode}
          className="superadmin-dashboard-accent-button inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition"
        >
          <Download size={15} aria-hidden="true" /> Download Barcode
        </button>
      </div>
    </div>
  );
}
