function createAttendanceController(attendanceService) {
  return {
    async location(request, response, next) {
      try {
        return response.json(await attendanceService.getLocation(request.auth));
      } catch (error) {
        return next(error);
      }
    },

    async clockIn(request, response, next) {
      try {
        const result = await attendanceService.clockIn(request.auth, request.body || {});
        return response
          .status(result.isNew ? 201 : 200)
          .json({ message: "Clocked in successfully.", attendance: result.attendance });
      } catch (error) {
        return next(error);
      }
    },

    async breakStart(request, response, next) {
      try {
        const result = await attendanceService.breakStart(request.auth, request.body || {});
        return response.json({ message: "Break started.", attendance: result.attendance });
      } catch (error) {
        return next(error);
      }
    },

    async breakEnd(request, response, next) {
      try {
        const result = await attendanceService.breakEnd(request.auth, request.body || {});
        return response.json({ message: "Break ended.", attendance: result.attendance });
      } catch (error) {
        return next(error);
      }
    },

    async clockOut(request, response, next) {
      try {
        const result = await attendanceService.clockOut(request.auth, request.body || {});
        return response.json({ message: "Clocked out successfully.", attendance: result.attendance });
      } catch (error) {
        return next(error);
      }
    },

    async save(request, response, next) {
      try {
        const result = await attendanceService.saveAttendance(request.auth, request.body || {});
        return response
          .status(result.isNew ? 201 : 200)
          .json({
            message: result.isNew ? "Attendance recorded successfully." : "Attendance updated successfully.",
            attendance: result.attendance,
          });
      } catch (error) {
        return next(error);
      }
    },

    async summary(request, response, next) {
      try {
        return response.json(await attendanceService.getSummary(request.auth, request.query || {}));
      } catch (error) {
        return next(error);
      }
    },

    async getByEmployeeDate(request, response, next) {
      try {
        const result = await attendanceService.getByEmployeeDate(request.auth, request.query || {});
        return response.json(result);
      } catch (error) {
        return next(error);
      }
    },

    async myAttendance(request, response, next) {
      try {
        return response.json(await attendanceService.getMyAttendance(request.auth, request.query || {}));
      } catch (error) {
        return next(error);
      }
    },

    async employeeAttendance(request, response, next) {
      try {
        return response.json(
          await attendanceService.getEmployeeAttendance(request.auth, request.params.employeeId, request.query || {}),
        );
      } catch (error) {
        return next(error);
      }
    },
  };
}

module.exports = { createAttendanceController };
