function createLabTestController(service) {
  function sendServiceResult(response, result, missingMessage) {
    if (result?.error) {
      response.status(result.status || 400).json({ message: result.error });
      return true;
    }
    if (!result) {
      response.status(404).json({ message: missingMessage });
      return true;
    }
    return false;
  }

  return {
    async tests(request, response, next) {
      try {
        const result = await service.tests(request.auth.user_id, request.query.testType);
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async employees(request, response, next) {
      try {
        const result = await service.employees(request.auth.user_id);
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async patient(request, response, next) {
      try {
        const result = await service.patient(request.auth.user_id, request.params.patientId);
        if (sendServiceResult(response, result, "Assigned patient not found.")) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async assign(request, response, next) {
      try {
        const result = await service.assign(request.auth.user_id, request.body || {});
        if (sendServiceResult(response, result)) return;
        return response.status(201).json({
          message: "Lab tests assigned successfully.",
          ...result,
        });
      } catch (error) {
        return next(error);
      }
    },

    async doctorAssignments(request, response, next) {
      try {
        const result = await service.doctorAssignments(request.auth.user_id, {
          q: request.query.q,
          status: request.query.status,
          patientId: request.query.patientId,
          page: request.query.page,
          pageSize: request.query.pageSize,
        });
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async employeeAssignments(request, response, next) {
      try {
        const result = await service.employeeAssignments(request.auth.user_id, {
          q: request.query.q,
          status: request.query.status,
          sampleType: request.query.sampleType,
          page: request.query.page,
          pageSize: request.query.pageSize,
        });
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async hospitalPatients(request, response, next) {
      try {
        const result = await service.hospitalPatients(request.auth.user_id);
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async hospitalDoctors(request, response, next) {
      try {
        const result = await service.hospitalDoctors(request.auth.user_id);
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async createEmployeeAssignment(request, response, next) {
      try {
        const result = await service.createEmployeeAssignment(request.auth.user_id, request.body || {});
        if (sendServiceResult(response, result)) return;
        return response.status(201).json({ message: "Lab test assigned successfully.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async employeeDashboard(request, response, next) {
      try {
        const result = await service.employeeDashboard(request.auth.user_id);
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async superAdminAssignments(request, response, next) {
      try {
        const result = await service.superAdminAssignments(request.auth.user_id, {
          hospitalId: request.query.hospitalId,
          q: request.query.q,
          status: request.query.status,
          page: request.query.page,
          pageSize: request.query.pageSize,
        });
        if (sendServiceResult(response, result)) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async status(request, response, next) {
      try {
        const result = await service.changeStatus(
          request.auth.user_id,
          request.params.id,
          request.body || {},
        );
        if (sendServiceResult(response, result, "Assigned lab test not found.")) return;
        return response.json({ message: "Lab test status updated.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async uploadReport(request, response, next) {
      try {
        const result = await service.uploadReport(
          request.auth.user_id,
          request.params.id,
          request.file,
          request.body?.resultSummary,
          request.body?.resultDate,
          request.body || {},
        );
        if (sendServiceResult(response, result, "Assigned lab test not found.")) return;
        return response.status(201).json({ message: "Lab report uploaded.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async uploadGroupReport(request, response, next) {
      try {
        let itemIds = [];
        try {
          itemIds = JSON.parse(request.body?.itemIds || "[]");
        } catch {
          itemIds = [];
        }
        const result = await service.uploadGroupReport(
          request.auth.user_id,
          itemIds,
          request.file,
          request.body?.resultSummary,
          request.body?.resultDate,
        );
        if (sendServiceResult(response, result, "Assigned lab tests not found.")) return;
        return response.status(201).json({ message: "PDF report uploaded.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async report(request, response, next) {
      try {
        const result = await service.report(request.auth.user_id, request.params.id);
        if (sendServiceResult(response, result, "Lab report not found.")) return;
        if (request.query.view === "1") {
          return response
            .type("application/pdf")
            .set("Content-Disposition", 'inline; filename="lab-report.pdf"')
            .sendFile(result.filePath, (error) => {
              if (error) next(error);
            });
        }
        if (request.query.download === "1") {
          return response.download(result.filePath, `${result.report.patientId || "lab-report"}.pdf`, (error) => {
            if (error) next(error);
          });
        }
        return response.json({ report: result.report });
      } catch (error) {
        return next(error);
      }
    },

    async review(request, response, next) {
      try {
        const result = await service.review(request.auth.user_id, request.params.id, request.body || {});
        if (sendServiceResult(response, result, "Assigned lab test not found.")) return;
        return response.json({ message: "Lab report marked as reviewed.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async collectSample(request, response, next) {
      try {
        const result = await service.collectSample(request.auth.user_id, request.params.id, request.body || {});
        if (sendServiceResult(response, result, "Assigned lab test not found.")) return;
        return response.status(201).json({ message: "Sample collection recorded.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async saveResult(request, response, next) {
      try {
        const result = await service.saveResult(request.auth.user_id, request.params.id, request.body || {});
        if (sendServiceResult(response, result, "Assigned lab test not found.")) return;
        return response.json({ message: "Test results saved.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async handover(request, response, next) {
      try {
        const result = await service.handoverReport(request.auth.user_id, request.params.id, request.body || {});
        if (sendServiceResult(response, result, "Sample record not found.")) return;
        return response.json({ message: "Report handover recorded.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async sampleRecord(request, response, next) {
      try {
        const result = await service.getSampleRecord(request.auth.user_id, request.params.id);
        if (sendServiceResult(response, result, "Sample record not found.")) return;
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async recordPayment(request, response, next) {
      try {
        const result = await service.recordPayment(request.auth.user_id, request.params.id, request.body || {});
        if (sendServiceResult(response, result, "Sample record not found.")) return;
        return response.json({ message: "Payment status updated.", ...result });
      } catch (error) {
        return next(error);
      }
    },

    async patientPortalReports(request, response, next) {
      try {
        const result = await service.patientPortalReports(request.query.q || "");
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createLabTestController };
