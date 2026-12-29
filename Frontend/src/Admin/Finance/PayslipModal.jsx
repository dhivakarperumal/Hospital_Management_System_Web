import { useRef } from "react";
import { Printer, ReceiptText } from "lucide-react";
import FormModal from "../../Pharmacist/FormModal";
import { formatPaymentMethod, money } from "./FinanceUI";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function formatRoleLabel(role) {
  const cleaned = String(role || "Staff").trim().replace(/[_-]+/g, " ");
  return cleaned.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function PayslipModal({ payslip, hospitalName, onClose }) {
  const printRef = useRef(null);

  if (!payslip) return null;

  const monthName = MONTHS[(Number(payslip.salary_month) || 1) - 1] || "Month";
  const year = payslip.salary_year || new Date().getFullYear();
  const slipCode = `SAL-${monthName.slice(0, 3).toUpperCase()}-${year}-${payslip.employee_code || payslip.id}`;

  const basicSalary = Number(payslip.basic_salary || 0);
  const allowances = Number(payslip.allowances || 0);
  const incentiveAmount = Number(payslip.incentive_amount || 0);
  const leaveDeduction = Number(payslip.leave_deduction || 0);
  const additionalDeduction = Number(payslip.additional_deduction || 0);
  const netPay = Number(payslip.total_salary || 0);
  const totalDeductions = leaveDeduction + additionalDeduction;

  const handlePrint = () => {
    if (!printRef.current) return;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      window.print();
      return;
    }
    printWindow.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Payslip_${payslip.employee_name}_${monthName}_${year}</title>
          <style>
            * { box-sizing: border-box; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
            body { margin: 0; padding: 28px; color: #0f172a; background: #fff; }
            .slip { max-width: 780px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 16px; overflow: hidden; }
            .header { background: linear-gradient(125deg, #082B59, #00877F); color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
            .header h1 { margin: 0; font-size: 22px; }
            .header p { margin: 4px 0 0; font-size: 12px; opacity: .85; }
            .body { padding: 24px 28px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
            .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
            .card h3 { margin: 0 0 10px; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #00877F; }
            .row { display: flex; justify-content: space-between; font-size: 12px; padding: 3px 0; gap: 8px; }
            .row span:first-child { color: #64748b; }
            .row strong { color: #082B59; text-align: right; }
            table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 12px; }
            th { text-align: left; padding: 8px 10px; background: #082B59; color: #fff; font-size: 10px; text-transform: uppercase; }
            td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
            .num { text-align: right; font-variant-numeric: tabular-nums; }
            .net { margin-top: 18px; background: #e5f6f3; border: 1px solid #99e2d8; border-radius: 12px; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; }
            .net span { font-size: 12px; font-weight: 700; color: #082B59; text-transform: uppercase; letter-spacing: .08em; }
            .net strong { font-size: 22px; color: #007a73; }
            .footer { margin-top: 18px; font-size: 11px; color: #64748b; text-align: center; }
            @media print { body { padding: 0; } .slip { border: none; } }
          </style>
        </head>
        <body>
          <div class="slip">
            <div class="header">
              <div>
                <h1>${hospitalName || payslip.hospital_name || "Q Techx Hospital"}</h1>
                <p>Official Employee Salary Payslip</p>
              </div>
              <div style="text-align:right">
                <strong style="font-size:16px;letter-spacing:.08em">PAY SLIP</strong>
                <p>${monthName} ${year}</p>
              </div>
            </div>
            <div class="body">
              <div class="grid">
                <div class="card">
                  <h3>Employee Details</h3>
                  <div class="row"><span>Name</span><strong>${payslip.employee_name}</strong></div>
                  <div class="row"><span>Employee Code</span><strong>${payslip.employee_code || "—"}</strong></div>
                  <div class="row"><span>Role</span><strong>${formatRoleLabel(payslip.employee_role)}</strong></div>
                  <div class="row"><span>Designation</span><strong>${payslip.designation || "—"}</strong></div>
                  <div class="row"><span>Pay Slip No</span><strong>${slipCode}</strong></div>
                </div>
                <div class="card">
                  <h3>Bank &amp; Payment Details</h3>
                  <div class="row"><span>Payment Date</span><strong>${payslip.payment_date || "—"}</strong></div>
                  <div class="row"><span>Payment Method</span><strong>${formatPaymentMethod(payslip.payment_method)}</strong></div>
                  <div class="row"><span>Bank Name</span><strong>${payslip.bank_name || "—"}</strong></div>
                  <div class="row"><span>Account No</span><strong>${payslip.account_number || "—"}</strong></div>
                  <div class="row"><span>IFSC / UPI</span><strong>${payslip.ifsc_code || payslip.upi_id || "—"}</strong></div>
                </div>
              </div>
              <div class="card" style="margin-bottom:14px">
                <h3>Attendance Summary</h3>
                <div style="display:flex;justify-content:space-between;font-size:12px">
                  <span>Present Days: <strong>${payslip.present_days}</strong></span>
                  <span>Half Days: <strong>${payslip.half_days || 0}</strong></span>
                  <span>Leave / Absent Days: <strong>${payslip.leave_days}</strong></span>
                  <span>Reference: <strong>${payslip.transaction_reference || "—"}</strong></span>
                </div>
              </div>
              <div class="grid">
                <div>
                  <table>
                    <thead><tr><th>Earnings</th><th class="num">Amount</th></tr></thead>
                    <tbody>
                      <tr><td>Basic Salary (Monthly)</td><td class="num">${money(basicSalary)}</td></tr>
                      <tr><td>Allowances</td><td class="num">${money(allowances)}</td></tr>
                      <tr><td>Incentive (${payslip.incentive_percentage || 0}%)</td><td class="num">${money(incentiveAmount)}</td></tr>
                    </tbody>
                  </table>
                </div>
                <div>
                  <table>
                    <thead><tr><th>Deductions</th><th class="num">Amount</th></tr></thead>
                    <tbody>
                      <tr><td>Leave / Absent Deduction</td><td class="num">${money(leaveDeduction)}</td></tr>
                      <tr><td>Additional Deduction</td><td class="num">${money(additionalDeduction)}</td></tr>
                      <tr><td><strong>Total Deductions</strong></td><td class="num"><strong>${money(totalDeductions)}</strong></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div class="net">
                <span>Net Payable Salary</span>
                <strong>${money(netPay)}</strong>
              </div>
              <p class="footer">This is a system-generated payslip from ${hospitalName || payslip.hospital_name || "Q Techx Hospital"}. No physical signature required.</p>
            </div>
          </div>
          <script>window.onload = function(){ window.print(); window.close(); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <FormModal
      className="h-[85vh] max-w-4xl"
      footer={(
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            className="h-10 cursor-pointer rounded-full border border-[#082B59]/25 bg-white px-5 text-xs font-semibold text-[#082B59] transition hover:bg-[#eef4fb]"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#00877F] to-[#00A99D] px-6 text-xs font-bold text-white shadow-md transition hover:from-[#00736C] hover:to-[#009389]"
            onClick={handlePrint}
            type="button"
          >
            <Printer className="h-4 w-4" />
            Print Payslip
          </button>
        </div>
      )}
      icon={ReceiptText}
      kicker={`Salary Payslip · ${slipCode}`}
      onClose={onClose}
      subtitle={`${monthName} ${year} · Paid on ${payslip.payment_date || "—"}`}
      title={payslip.employee_name}
    >
      <div className="space-y-5 p-5 sm:p-6" ref={printRef}>
        <div className="overflow-hidden rounded-2xl border border-[#082B59]/12 bg-white shadow-sm">
          <div
            className="flex flex-col justify-between gap-4 px-5 py-5 text-white sm:flex-row sm:items-center"
            style={{ background: "linear-gradient(125deg, #082B59 0%, #0A5273 52%, #00877F 100%)" }}
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-md">
                <img alt="Hospital logo" className="h-full w-full object-contain" src="/images/tab.png" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold tracking-tight">
                  {hospitalName || payslip.hospital_name || "Q Techx Hospital"}
                </h3>
                <p className="text-xs text-white/80">Official Employee Salary Payslip</p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#7BE9DD]">
                {monthName} {year}
              </p>
              <p className="mt-0.5 font-mono text-xs text-white/85">{slipCode}</p>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#082B59]/10 bg-[#f6f9fd] p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#00877F]">Employee Details</p>
                <dl className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Name</dt><dd className="font-bold text-[#082B59]">{payslip.employee_name}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Employee Code</dt><dd className="font-mono font-semibold text-[#082B59]">{payslip.employee_code || "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Role</dt><dd className="font-semibold text-[#082B59]">{formatRoleLabel(payslip.employee_role)}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Designation</dt><dd className="font-semibold text-[#082B59]">{payslip.designation || "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Joining Date</dt><dd className="font-semibold text-[#082B59]">{payslip.joining_date || "—"}</dd></div>
                </dl>
              </div>

              <div className="rounded-xl border border-[#082B59]/10 bg-[#f4fbf9] p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#087EBD]">Bank &amp; Payment</p>
                <dl className="mt-2.5 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Payment Method</dt><dd className="font-bold text-[#082B59]">{formatPaymentMethod(payslip.payment_method)}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Payment Date</dt><dd className="font-semibold text-[#082B59]">{payslip.payment_date || "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Bank Name</dt><dd className="font-semibold text-[#082B59]">{payslip.bank_name || "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">Account Number</dt><dd className="font-mono font-semibold text-[#082B59]">{payslip.account_number || "—"}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-slate-500">IFSC / UPI</dt><dd className="font-mono font-semibold text-[#082B59]">{payslip.ifsc_code || payslip.upi_id || "—"}</dd></div>
                </dl>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-[#00877F]/15 bg-[#e5f6f3]/70 p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-slate-500">Present Days</p>
                <p className="mt-1 text-lg font-extrabold text-[#007a73]">{payslip.present_days}</p>
              </div>
              <div className="rounded-xl border border-[#087EBD]/15 bg-[#e3f5fc]/70 p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-slate-500">Half Days</p>
                <p className="mt-1 text-lg font-extrabold text-[#087EBD]">{payslip.half_days || 0}</p>
              </div>
              <div className="rounded-xl border border-[#082B59]/12 bg-[#eaf1fa]/80 p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-slate-500">Leave / Absent</p>
                <p className="mt-1 text-lg font-extrabold text-[#082B59]">{payslip.leave_days}</p>
              </div>
              <div className="rounded-xl border border-[#082B59]/12 bg-white p-3 text-center">
                <p className="text-[10px] font-bold uppercase text-slate-500">Txn Ref</p>
                <p className="mt-1 truncate font-mono text-xs font-bold text-[#082B59]">{payslip.transaction_reference || "—"}</p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="overflow-hidden rounded-xl border border-[#00877F]/15">
                <div className="bg-[#00877F] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-white">
                  Earnings Breakdown
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-100">
                    <tr><td className="px-4 py-2.5 text-slate-600">Basic Salary (Monthly)</td><td className="px-4 py-2.5 text-right font-semibold text-[#082B59]">{money(basicSalary)}</td></tr>
                    <tr><td className="px-4 py-2.5 text-slate-600">Allowances</td><td className="px-4 py-2.5 text-right font-semibold text-[#082B59]">{money(allowances)}</td></tr>
                    <tr><td className="px-4 py-2.5 text-slate-600">Incentive ({payslip.incentive_percentage || 0}%)</td><td className="px-4 py-2.5 text-right font-semibold text-[#007a73]">{money(incentiveAmount)}</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#082B59]/15">
                <div className="bg-[#082B59] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-white">
                  Deductions Breakdown
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-100">
                    <tr><td className="px-4 py-2.5 text-slate-600">Leave / Absent Deduction</td><td className="px-4 py-2.5 text-right font-semibold text-[#082B59]">{money(leaveDeduction)}</td></tr>
                    <tr><td className="px-4 py-2.5 text-slate-600">Additional Deduction</td><td className="px-4 py-2.5 text-right font-semibold text-[#082B59]">{money(additionalDeduction)}</td></tr>
                    <tr className="bg-slate-50"><td className="px-4 py-2.5 font-bold text-[#082B59]">Total Deductions</td><td className="px-4 py-2.5 text-right font-bold text-[#082B59]">{money(totalDeductions)}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#00877F]/25 bg-gradient-to-r from-[#e5f6f3] to-[#eaf4fd] px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#082B59]">Net Payable Salary</p>
                <p className="text-xs text-slate-600">Earned based on {payslip.present_days} present &amp; {payslip.half_days || 0} half days</p>
              </div>
              <p className="text-2xl font-extrabold text-[#007a73] tabular-nums">{money(netPay)}</p>
            </div>
          </div>
        </div>
      </div>
    </FormModal>
  );
}
