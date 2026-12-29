export default function DiagnosticPaymentFields({ details, onChange }) {
  const fieldClass = "mt-1.5 h-10 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 text-sm text-[#082B59] outline-none focus:border-[#00877F] focus:ring-4 focus:ring-[#00A99D]/15";
  const update = (name, value) => onChange((current) => ({ ...current, [name]: value }));
  const minimumPayment = Math.max(Number(details.reportAmount) || 0.01, 0.01);

  return (
    <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
      <div>
        <h3 className="text-xs font-bold text-[#082B59]">Payment collection</h3>
        <p className="mt-1 text-[10px] text-slate-600">Record full payment before submitting the diagnostic report.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-[#082B59]">
          Test fee (₹) <span className="text-rose-500">*</span>
          <input
            className={fieldClass}
            min="0.01"
            onChange={(event) => update("reportAmount", event.target.value)}
            required
            step="0.01"
            type="number"
            value={details.reportAmount}
          />
        </label>
        <label className="block text-xs font-semibold text-[#082B59]">
          Amount collected (₹) <span className="text-rose-500">*</span>
          <input
            className={fieldClass}
            max={Number(details.reportAmount) || undefined}
            min={minimumPayment}
            onChange={(event) => update("amountPaid", event.target.value)}
            required
            step="0.01"
            type="number"
            value={details.amountPaid}
          />
        </label>
        <label className="block text-xs font-semibold text-[#082B59]">
          Payment method <span className="text-rose-500">*</span>
          <select
            className={fieldClass}
            onChange={(event) => update("paymentMethod", event.target.value)}
            required
            value={details.paymentMethod}
          >
            {["Cash", "UPI", "Card", "Bank Transfer"].map((method) => (
              <option key={method} value={method}>{method}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-[#082B59]">
          Payment reference
          <input
            className={fieldClass}
            maxLength={191}
            onChange={(event) => update("paymentReference", event.target.value)}
            value={details.paymentReference}
          />
        </label>
      </div>
    </section>
  );
}
