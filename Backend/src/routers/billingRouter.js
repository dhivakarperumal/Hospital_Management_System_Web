const express = require("express");

function createBillingRouter(controller, access) {
  const router = express.Router();
  const canRead = access.requireRoles([
    "superadmin", "admin", "receptionist", "doctor", "cashier",
  ]);
  const canCreate = access.requireRoles([
    "superadmin", "admin", "receptionist", "cashier",
  ]);
  const canCollect = access.requireRoles(["superadmin", "admin", "receptionist", "cashier"]);
  const canAppend = access.requireRoles(["superadmin", "admin", "receptionist", "cashier"]);
  const canCancel = access.requireRoles(["superadmin", "admin", "receptionist"]);
  const canRequestRefund = access.requireRoles(["superadmin", "admin", "receptionist", "cashier"]);
  const canReviewRefund = access.requireRoles(["superadmin", "admin"]);
  const canProcessRefund = access.requireRoles(["superadmin", "admin", "cashier"]);

  router.use(access.authenticate);
  router.get("/billing/patients", canRead, controller.patients);
  router.get("/billing/options", canRead, controller.options);
  router.get("/billing/integrations/:patientId", canRead, controller.integrations);
  router.get("/billing/dashboard", canRead, controller.dashboard);
  router.get("/billing/reports", canRead, controller.reports);
  router.get("/billing/refunds", canRequestRefund, controller.refunds);
  router.post("/billing/admissions/finalize", canCollect, controller.finalizeAdmission);
  router.get("/billing", canRead, controller.list);
  router.post("/billing", canCreate, controller.create);
  router.get("/billing/:id", canRead, controller.get);
  router.post("/billing/:id/items", canAppend, controller.appendItems);
  router.post("/billing/:id/payments", canCollect, controller.collectPayment);
  router.post("/billing/:id/cancel", canCancel, controller.cancel);
  router.post("/billing/:id/refunds", canRequestRefund, controller.requestRefund);
  router.post("/billing/refunds/:id/review", canReviewRefund, controller.reviewRefund);
  router.post("/billing/refunds/:id/process", canProcessRefund, controller.processRefund);
  return router;
}

module.exports = createBillingRouter;
