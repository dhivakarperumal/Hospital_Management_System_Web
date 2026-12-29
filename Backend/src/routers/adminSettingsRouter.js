const express = require("express");
const jwt = require("jsonwebtoken");

const ALLOWED_ROLES = new Set(["admin", "superadmin"]);
const ALLOWED_OFFER_ICONS = new Set([
  "Tag",
  "Sparkles",
  "ShoppingBag",
  "Gift",
  "Zap",
  "Percent",
  "Heart",
  "Star",
  "ShoppingCart",
]);
const ALLOWED_PAYMENT_TERMS = new Set([
  "Payment due on delivery",
  "Pay before dispatch",
  "Full payment required",
  "Payment due at billing counter",
  "Pay before consultation",
]);
const ALLOWED_DELIVERY_AREAS = new Set(["Local", "City", "Custom radius"]);
const ALLOWED_TAX_MODES = new Set(["Exclusive", "Inclusive"]);

function requireSettingsAuth(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to manage settings." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    const role = String(request.auth.role || "").toLowerCase();
    if (!ALLOWED_ROLES.has(role)) {
      return response.status(403).json({ message: "Admin access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

function safeJson(value, fallback = {}) {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "object") return value;
  try {
    const parsed = JSON.parse(value);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function cleanText(value, maxLen = 255) {
  return String(value ?? "").trim().slice(0, maxLen);
}

function cleanCoord(value, min, max) {
  if (value === "" || value === null || value === undefined) return "";
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return String(num);
}

function parseNonNegative(value, fallback = 0) {
  if (value === "" || value === null || value === undefined) return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function parseOptionalPositiveInt(value) {
  if (value === "" || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) return undefined;
  return num;
}

function parseDateOrNull(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return undefined;
  return trimmed;
}

function parsePositiveId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function resolveBranchContext(pool, userId) {
  const [branchRows] = await pool.execute(
    `SELECT id, shop_name, owner_name, mobile, email, gst_number, address, city, district, state, pincode
     FROM hospital_branches
     WHERE owner_user_id = ?
     ORDER BY id DESC
     LIMIT 1`,
    [userId],
  );
  const branch = branchRows[0] || null;
  const [userRows] = await pool.execute(
    "SELECT username, email, phone, address FROM users WHERE id = ? LIMIT 1",
    [userId],
  );
  const user = userRows[0] || null;
  return {
    branch,
    user,
    branchKey: branch ? `branch:${branch.id}` : "global",
  };
}

function buildDefaultReceiptSettings(branch, user) {
  const city = cleanText(branch?.city, 100);
  const district = cleanText(branch?.district, 100);
  const state = cleanText(branch?.state, 100);
  const pincode = cleanText(branch?.pincode, 16);
  const address = cleanText(branch?.address || user?.address, 400);
  const businessName = cleanText(branch?.shop_name || "Q Techx Hospital", 191);

  return {
    businessName,
    tagline: "Compassionate Care · Trusted Excellence",
    phone: cleanText(branch?.mobile || user?.phone, 32),
    email: cleanText(branch?.email || user?.email, 191),
    website: "",
    gstin: cleanText(branch?.gst_number, 20).toUpperCase(),
    address,
    footerNote: "Thank you for choosing Q Techx Hospital. Wishing you good health!",
    logoUrl: "",
    showGstBreakdown: true,
    showDepositLine: false,
    shopLocation: {
      city,
      district,
      state,
      country: "India",
      pincode,
      latitude: "",
      longitude: "",
      attendanceRadiusMeters: 300,
    },
    delivery: {
      storeName: businessName,
      address,
      city,
      district,
      state,
      country: "India",
      pincode,
      perKmCharge: "",
      freeDeliveryMinimum: "",
      maxDeliveryDistance: "",
      latitude: "",
      longitude: "",
      deliveryArea: "Local",
      estimatedDelivery: "30–45 mins within city",
    },
    paymentMethods: {
      cashPayments: true,
      upiPayments: true,
      cardPayments: true,
      onlinePayments: true,
      upiId: "",
      paymentTerms: "Payment due at billing counter",
    },
  };
}

function mergeReceiptSettings(defaults, stored) {
  const data = stored && typeof stored === "object" ? stored : {};
  const shopLocation = {
    ...defaults.shopLocation,
    ...(data.shopLocation && typeof data.shopLocation === "object" ? data.shopLocation : {}),
  };
  const delivery = {
    ...defaults.delivery,
    ...(data.delivery && typeof data.delivery === "object" ? data.delivery : {}),
  };
  const paymentMethods = {
    ...defaults.paymentMethods,
    ...(data.paymentMethods && typeof data.paymentMethods === "object" ? data.paymentMethods : {}),
  };

  return {
    ...defaults,
    businessName: cleanText(data.businessName, 191) || defaults.businessName,
    tagline: data.tagline !== undefined ? cleanText(data.tagline, 191) : defaults.tagline,
    phone: data.phone !== undefined ? cleanText(data.phone, 32) : defaults.phone,
    email: data.email !== undefined ? cleanText(data.email, 191) : defaults.email,
    website: data.website !== undefined ? cleanText(data.website, 191) : defaults.website,
    gstin: data.gstin !== undefined ? cleanText(data.gstin, 20).toUpperCase() : defaults.gstin,
    address: data.address !== undefined ? cleanText(data.address, 400) : defaults.address,
    footerNote: data.footerNote !== undefined ? cleanText(data.footerNote, 500) : defaults.footerNote,
    logoUrl: data.logoUrl !== undefined ? cleanText(data.logoUrl, 255) : defaults.logoUrl,
    showGstBreakdown: Boolean(data.showGstBreakdown ?? defaults.showGstBreakdown),
    showDepositLine: Boolean(data.showDepositLine ?? defaults.showDepositLine),
    shopLocation: {
      city: cleanText(shopLocation.city, 100),
      district: cleanText(shopLocation.district, 100),
      state: cleanText(shopLocation.state, 100),
      country: cleanText(shopLocation.country || "India", 100),
      pincode: cleanText(shopLocation.pincode, 16),
      latitude: shopLocation.latitude === "" ? "" : cleanText(shopLocation.latitude, 32),
      longitude: shopLocation.longitude === "" ? "" : cleanText(shopLocation.longitude, 32),
      attendanceRadiusMeters:
        shopLocation.attendanceRadiusMeters !== undefined && shopLocation.attendanceRadiusMeters !== ""
          ? Number(shopLocation.attendanceRadiusMeters)
          : 300,
    },
    delivery: {
      storeName: cleanText(delivery.storeName, 191) || defaults.businessName,
      address: cleanText(delivery.address, 400),
      city: cleanText(delivery.city, 100),
      district: cleanText(delivery.district, 100),
      state: cleanText(delivery.state, 100),
      country: cleanText(delivery.country || "India", 100),
      pincode: cleanText(delivery.pincode, 16),
      perKmCharge: delivery.perKmCharge === "" ? "" : String(delivery.perKmCharge ?? ""),
      freeDeliveryMinimum: delivery.freeDeliveryMinimum === "" ? "" : String(delivery.freeDeliveryMinimum ?? ""),
      maxDeliveryDistance: delivery.maxDeliveryDistance === "" ? "" : String(delivery.maxDeliveryDistance ?? ""),
      latitude: delivery.latitude === "" ? "" : cleanText(delivery.latitude, 32),
      longitude: delivery.longitude === "" ? "" : cleanText(delivery.longitude, 32),
      deliveryArea: ALLOWED_DELIVERY_AREAS.has(delivery.deliveryArea) ? delivery.deliveryArea : "Local",
      estimatedDelivery: cleanText(delivery.estimatedDelivery, 100) || defaults.delivery.estimatedDelivery,
    },
    paymentMethods: {
      cashPayments: Boolean(paymentMethods.cashPayments),
      upiPayments: Boolean(paymentMethods.upiPayments),
      cardPayments: Boolean(paymentMethods.cardPayments),
      onlinePayments: Boolean(paymentMethods.onlinePayments),
      upiId: cleanText(paymentMethods.upiId, 120),
      paymentTerms: ALLOWED_PAYMENT_TERMS.has(paymentMethods.paymentTerms)
        ? paymentMethods.paymentTerms
        : defaults.paymentMethods.paymentTerms,
    },
  };
}

function buildDefaultGstSettings(branch) {
  return {
    gstEnabled: false,
    gstPercentage: 18,
    taxMode: "Exclusive",
    gstin: cleanText(branch?.gst_number, 20).toUpperCase(),
    sacCode: "",
    splitCgstSgst: true,
    applyOnDriver: false,
    applyOnAccessories: false,
  };
}

function serializeCoupon(row) {
  const categories = safeJson(row.applicable_categories, ["All Services"]);
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    description: row.description || "",
    discount_type: row.discount_type,
    discount_value: Number(row.discount_value || 0),
    min_booking_amount: Number(row.min_booking_amount || 0),
    max_discount_amount: row.max_discount_amount === null ? null : Number(row.max_discount_amount),
    valid_from: row.valid_from || "",
    valid_until: row.valid_until || "",
    usage_limit: row.usage_limit === null ? null : Number(row.usage_limit),
    used_count: Number(row.used_count || 0),
    applicable_categories: Array.isArray(categories) && categories.length > 0 ? categories : ["All Services"],
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function serializeOffer(row) {
  return {
    id: row.id,
    title: row.title,
    offer_percentage: Number(row.offer_percentage || 0),
    description: row.description || "",
    icon: ALLOWED_OFFER_ICONS.has(row.icon) ? row.icon : "Tag",
    status: row.status === "inactive" ? "inactive" : "active",
    show_in_header: Boolean(row.show_in_header),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function createAdminSettingsRouter(pool) {
  const router = express.Router();

  router.get("/receipt-settings", requireSettingsAuth, async (request, response, next) => {
    try {
      const { branch, user, branchKey } = await resolveBranchContext(pool, request.auth.id);
      const defaults = buildDefaultReceiptSettings(branch, user);
      const [rows] = await pool.execute(
        "SELECT settings FROM receipt_settings WHERE branch_key = ? LIMIT 1",
        [branchKey],
      );
      const stored = rows[0] ? safeJson(rows[0].settings, {}) : {};
      return response.json(mergeReceiptSettings(defaults, stored));
    } catch (error) {
      return next(error);
    }
  });

  router.put("/receipt-settings", requireSettingsAuth, async (request, response, next) => {
    try {
      const { branch, user, branchKey } = await resolveBranchContext(pool, request.auth.id);
      const defaults = buildDefaultReceiptSettings(branch, user);
      const [existingRows] = await pool.execute(
        "SELECT settings FROM receipt_settings WHERE branch_key = ? LIMIT 1",
        [branchKey],
      );
      const existing = existingRows[0] ? safeJson(existingRows[0].settings, {}) : {};
      const body = request.body && typeof request.body === "object" ? request.body : {};

      const merged = mergeReceiptSettings(defaults, {
        ...existing,
        ...body,
        shopLocation: {
          ...(existing.shopLocation || {}),
          ...(body.shopLocation && typeof body.shopLocation === "object" ? body.shopLocation : {}),
        },
        delivery: {
          ...(existing.delivery || {}),
          ...(body.delivery && typeof body.delivery === "object" ? body.delivery : {}),
        },
        paymentMethods: {
          ...(existing.paymentMethods || {}),
          ...(body.paymentMethods && typeof body.paymentMethods === "object" ? body.paymentMethods : {}),
        },
      });

      const locLat = cleanCoord(merged.shopLocation.latitude, -90, 90);
      const locLng = cleanCoord(merged.shopLocation.longitude, -180, 180);
      if (locLat === null || locLng === null) {
        return response.status(400).json({ message: "Shop coordinates are out of valid latitude/longitude range." });
      }
      merged.shopLocation.latitude = locLat;
      merged.shopLocation.longitude = locLng;

      const rawRadius = body.shopLocation?.attendanceRadiusMeters ?? merged.shopLocation.attendanceRadiusMeters;
      const parsedRadius = rawRadius === "" || rawRadius === null || rawRadius === undefined ? 300 : Number(rawRadius);
      if (!Number.isFinite(parsedRadius) || parsedRadius < 50 || parsedRadius > 1000) {
        return response.status(400).json({ message: "Attendance geofence radius must be between 50m and 1000m (recommended: 200m–300m)." });
      }
      merged.shopLocation.attendanceRadiusMeters = Math.round(parsedRadius);

      const delLat = cleanCoord(merged.delivery.latitude, -90, 90);
      const delLng = cleanCoord(merged.delivery.longitude, -180, 180);
      if (delLat === null || delLng === null) {
        return response.status(400).json({ message: "Dispatch coordinates are out of valid latitude/longitude range." });
      }
      merged.delivery.latitude = delLat;
      merged.delivery.longitude = delLng;

      for (const field of ["perKmCharge", "freeDeliveryMinimum", "maxDeliveryDistance"]) {
        if (merged.delivery[field] !== "") {
          const parsed = parseNonNegative(merged.delivery[field], null);
          if (parsed === null) {
            return response.status(400).json({ message: "Delivery charges and distances must be non-negative numbers." });
          }
        }
      }
      if (Number(merged.delivery.maxDeliveryDistance || 0) > 20015) {
        return response.status(400).json({ message: "Maximum service distance cannot exceed 20,015 km." });
      }

      await pool.execute(
        `INSERT INTO receipt_settings (branch_key, settings)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE settings = VALUES(settings)`,
        [branchKey, JSON.stringify(merged)],
      );

      return response.json(merged);
    } catch (error) {
      return next(error);
    }
  });

  router.get("/gst-settings", requireSettingsAuth, async (request, response, next) => {
    try {
      const { branch, branchKey } = await resolveBranchContext(pool, request.auth.id);
      const defaults = buildDefaultGstSettings(branch);
      const [rows] = await pool.execute(
        "SELECT settings FROM gst_settings WHERE branch_key = ? LIMIT 1",
        [branchKey],
      );
      const stored = rows[0] ? safeJson(rows[0].settings, {}) : {};
      return response.json({
        ...defaults,
        gstEnabled: Boolean(stored.gstEnabled ?? defaults.gstEnabled),
        gstPercentage: Number.isFinite(Number(stored.gstPercentage)) ? Number(stored.gstPercentage) : defaults.gstPercentage,
        taxMode: ALLOWED_TAX_MODES.has(stored.taxMode) ? stored.taxMode : defaults.taxMode,
        gstin: stored.gstin !== undefined ? cleanText(stored.gstin, 20).toUpperCase() : defaults.gstin,
        sacCode: stored.sacCode !== undefined ? cleanText(stored.sacCode, 20) : defaults.sacCode,
        splitCgstSgst: Boolean(stored.splitCgstSgst ?? defaults.splitCgstSgst),
        applyOnDriver: Boolean(stored.applyOnDriver ?? defaults.applyOnDriver),
        applyOnAccessories: Boolean(stored.applyOnAccessories ?? defaults.applyOnAccessories),
      });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/gst-settings", requireSettingsAuth, async (request, response, next) => {
    try {
      const { branch, branchKey } = await resolveBranchContext(pool, request.auth.id);
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const rate = Number(body.gstPercentage ?? 0);
      if (!Number.isFinite(rate) || rate < 0 || rate > 50) {
        return response.status(400).json({ message: "GST percentage must be between 0 and 50." });
      }
      const taxMode = ALLOWED_TAX_MODES.has(body.taxMode) ? body.taxMode : "Exclusive";
      const payload = {
        gstEnabled: Boolean(body.gstEnabled),
        gstPercentage: rate,
        taxMode,
        gstin: cleanText(body.gstin ?? branch?.gst_number, 20).toUpperCase(),
        sacCode: cleanText(body.sacCode, 20),
        splitCgstSgst: Boolean(body.splitCgstSgst),
        applyOnDriver: Boolean(body.applyOnDriver),
        applyOnAccessories: Boolean(body.applyOnAccessories),
      };

      await pool.execute(
        `INSERT INTO gst_settings (branch_key, settings)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE settings = VALUES(settings)`,
        [branchKey, JSON.stringify(payload)],
      );

      return response.json(payload);
    } catch (error) {
      return next(error);
    }
  });

  router.get("/coupons", requireSettingsAuth, async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        `SELECT id, code, title, description, discount_type, discount_value,
                min_booking_amount, max_discount_amount,
                DATE_FORMAT(valid_from, '%Y-%m-%d') AS valid_from,
                DATE_FORMAT(valid_until, '%Y-%m-%d') AS valid_until,
                usage_limit, used_count, applicable_categories, status, created_at, updated_at
         FROM coupons
         ORDER BY created_at DESC, id DESC`,
      );
      return response.json(rows.map(serializeCoupon));
    } catch (error) {
      return next(error);
    }
  });

  router.post("/coupons", requireSettingsAuth, async (request, response, next) => {
    try {
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const code = cleanText(body.code, 64).toUpperCase().replace(/\s+/g, "");
      const title = cleanText(body.title, 191);
      const description = cleanText(body.description, 2000) || null;
      const discountType = body.discount_type === "Fixed" ? "Fixed" : "Percentage";
      const discountValue = Number(body.discount_value);
      const minBookingAmount = parseNonNegative(body.min_booking_amount, 0);
      const maxDiscountRaw = body.max_discount_amount;
      const maxDiscountAmount = maxDiscountRaw === "" || maxDiscountRaw === null || maxDiscountRaw === undefined
        ? null
        : parseNonNegative(maxDiscountRaw, null);
      const validFrom = parseDateOrNull(body.valid_from);
      const validUntil = parseDateOrNull(body.valid_until);
      const usageLimit = parseOptionalPositiveInt(body.usage_limit);
      const categories = Array.isArray(body.applicable_categories) && body.applicable_categories.length > 0
        ? body.applicable_categories.map((item) => cleanText(item, 64)).filter(Boolean)
        : ["All Services"];
      const status = body.status === "Inactive" ? "Inactive" : "Active";

      if (!code || !/^[A-Z0-9_-]+$/.test(code)) {
        return response.status(400).json({ message: "Enter a valid coupon code using letters, numbers, hyphens, or underscores." });
      }
      if (!title) return response.status(400).json({ message: "Coupon title is required." });
      if (!Number.isFinite(discountValue) || discountValue <= 0) {
        return response.status(400).json({ message: "Discount value must be greater than 0." });
      }
      if (discountType === "Percentage" && discountValue > 100) {
        return response.status(400).json({ message: "Percentage discount cannot exceed 100%." });
      }
      if (minBookingAmount === null || (maxDiscountAmount === null && maxDiscountRaw !== "" && maxDiscountRaw !== null && maxDiscountRaw !== undefined)) {
        return response.status(400).json({ message: "Order minimums and discount caps must be non-negative." });
      }
      if (validFrom === undefined || validUntil === undefined) {
        return response.status(400).json({ message: "Validity dates must use YYYY-MM-DD format." });
      }
      if (validFrom && validUntil && validUntil < validFrom) {
        return response.status(400).json({ message: "Valid Until date cannot be earlier than Valid From date." });
      }
      if (usageLimit === undefined) {
        return response.status(400).json({ message: "Usage limit must be a positive whole number." });
      }

      const [result] = await pool.execute(
        `INSERT INTO coupons (
           code, title, description, discount_type, discount_value,
           min_booking_amount, max_discount_amount, valid_from, valid_until,
           usage_limit, applicable_categories, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          code,
          title,
          description,
          discountType,
          discountValue,
          minBookingAmount,
          maxDiscountAmount,
          validFrom,
          validUntil,
          usageLimit,
          JSON.stringify(categories),
          status,
        ],
      );

      const [rows] = await pool.execute(
        `SELECT id, code, title, description, discount_type, discount_value,
                min_booking_amount, max_discount_amount,
                DATE_FORMAT(valid_from, '%Y-%m-%d') AS valid_from,
                DATE_FORMAT(valid_until, '%Y-%m-%d') AS valid_until,
                usage_limit, used_count, applicable_categories, status, created_at, updated_at
         FROM coupons WHERE id = ? LIMIT 1`,
        [result.insertId],
      );
      return response.status(201).json(serializeCoupon(rows[0]));
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "A coupon with this code already exists." });
      }
      return next(error);
    }
  });

  router.put("/coupons/:id", requireSettingsAuth, async (request, response, next) => {
    try {
      const id = parsePositiveId(request.params.id);
      if (!id) return response.status(400).json({ message: "Invalid coupon ID." });

      const body = request.body && typeof request.body === "object" ? request.body : {};
      const code = cleanText(body.code, 64).toUpperCase().replace(/\s+/g, "");
      const title = cleanText(body.title, 191);
      const description = cleanText(body.description, 2000) || null;
      const discountType = body.discount_type === "Fixed" ? "Fixed" : "Percentage";
      const discountValue = Number(body.discount_value);
      const minBookingAmount = parseNonNegative(body.min_booking_amount, 0);
      const maxDiscountRaw = body.max_discount_amount;
      const maxDiscountAmount = maxDiscountRaw === "" || maxDiscountRaw === null || maxDiscountRaw === undefined
        ? null
        : parseNonNegative(maxDiscountRaw, null);
      const validFrom = parseDateOrNull(body.valid_from);
      const validUntil = parseDateOrNull(body.valid_until);
      const usageLimit = parseOptionalPositiveInt(body.usage_limit);
      const categories = Array.isArray(body.applicable_categories) && body.applicable_categories.length > 0
        ? body.applicable_categories.map((item) => cleanText(item, 64)).filter(Boolean)
        : ["All Services"];
      const status = body.status === "Inactive" ? "Inactive" : "Active";

      if (!code || !/^[A-Z0-9_-]+$/.test(code)) {
        return response.status(400).json({ message: "Enter a valid coupon code using letters, numbers, hyphens, or underscores." });
      }
      if (!title) return response.status(400).json({ message: "Coupon title is required." });
      if (!Number.isFinite(discountValue) || discountValue <= 0) {
        return response.status(400).json({ message: "Discount value must be greater than 0." });
      }
      if (discountType === "Percentage" && discountValue > 100) {
        return response.status(400).json({ message: "Percentage discount cannot exceed 100%." });
      }
      if (minBookingAmount === null || (maxDiscountAmount === null && maxDiscountRaw !== "" && maxDiscountRaw !== null && maxDiscountRaw !== undefined)) {
        return response.status(400).json({ message: "Order minimums and discount caps must be non-negative." });
      }
      if (validFrom === undefined || validUntil === undefined) {
        return response.status(400).json({ message: "Validity dates must use YYYY-MM-DD format." });
      }
      if (validFrom && validUntil && validUntil < validFrom) {
        return response.status(400).json({ message: "Valid Until date cannot be earlier than Valid From date." });
      }
      if (usageLimit === undefined) {
        return response.status(400).json({ message: "Usage limit must be a positive whole number." });
      }

      const [result] = await pool.execute(
        `UPDATE coupons
         SET code = ?, title = ?, description = ?, discount_type = ?, discount_value = ?,
             min_booking_amount = ?, max_discount_amount = ?, valid_from = ?, valid_until = ?,
             usage_limit = ?, applicable_categories = ?, status = ?
         WHERE id = ?`,
        [
          code,
          title,
          description,
          discountType,
          discountValue,
          minBookingAmount,
          maxDiscountAmount,
          validFrom,
          validUntil,
          usageLimit,
          JSON.stringify(categories),
          status,
          id,
        ],
      );
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Coupon not found." });
      }

      const [rows] = await pool.execute(
        `SELECT id, code, title, description, discount_type, discount_value,
                min_booking_amount, max_discount_amount,
                DATE_FORMAT(valid_from, '%Y-%m-%d') AS valid_from,
                DATE_FORMAT(valid_until, '%Y-%m-%d') AS valid_until,
                usage_limit, used_count, applicable_categories, status, created_at, updated_at
         FROM coupons WHERE id = ? LIMIT 1`,
        [id],
      );
      return response.json(serializeCoupon(rows[0]));
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") {
        return response.status(409).json({ message: "A coupon with this code already exists." });
      }
      return next(error);
    }
  });

  router.delete("/coupons/:id", requireSettingsAuth, async (request, response, next) => {
    try {
      const id = parsePositiveId(request.params.id);
      if (!id) return response.status(400).json({ message: "Invalid coupon ID." });
      const [result] = await pool.execute("DELETE FROM coupons WHERE id = ?", [id]);
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Coupon not found." });
      }
      return response.json({ deleted: true, id });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/offers/admin", requireSettingsAuth, async (request, response, next) => {
    try {
      const [rows] = await pool.execute(
        `SELECT id, title, offer_percentage, description, icon, status, show_in_header, created_at, updated_at
         FROM offers
         ORDER BY created_at DESC, id DESC`,
      );
      return response.json({ offers: rows.map(serializeOffer) });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/offers", requireSettingsAuth, async (request, response, next) => {
    try {
      const body = request.body && typeof request.body === "object" ? request.body : {};
      const title = cleanText(body.title, 160);
      const percentage = Number(body.offer_percentage);
      const description = cleanText(body.description, 5000) || null;
      const icon = ALLOWED_OFFER_ICONS.has(body.icon) ? body.icon : "Tag";
      const status = body.status === "inactive" ? "inactive" : "active";
      const showInHeader = Boolean(body.show_in_header);

      if (!title) return response.status(400).json({ message: "Offer title is required." });
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        return response.status(400).json({ message: "Offer percentage must be between 0 and 100." });
      }

      const [result] = await pool.execute(
        `INSERT INTO offers (title, offer_percentage, description, icon, status, show_in_header)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [title, percentage, description, icon, status, showInHeader ? 1 : 0],
      );
      const [rows] = await pool.execute(
        `SELECT id, title, offer_percentage, description, icon, status, show_in_header, created_at, updated_at
         FROM offers WHERE id = ? LIMIT 1`,
        [result.insertId],
      );
      return response.status(201).json({ offer: serializeOffer(rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.put("/offers/:id", requireSettingsAuth, async (request, response, next) => {
    try {
      const id = parsePositiveId(request.params.id);
      if (!id) return response.status(400).json({ message: "Invalid offer ID." });

      const body = request.body && typeof request.body === "object" ? request.body : {};
      const title = cleanText(body.title, 160);
      const percentage = Number(body.offer_percentage);
      const description = cleanText(body.description, 5000) || null;
      const icon = ALLOWED_OFFER_ICONS.has(body.icon) ? body.icon : "Tag";
      const status = body.status === "inactive" ? "inactive" : "active";
      const showInHeader = Boolean(body.show_in_header);

      if (!title) return response.status(400).json({ message: "Offer title is required." });
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        return response.status(400).json({ message: "Offer percentage must be between 0 and 100." });
      }

      const [result] = await pool.execute(
        `UPDATE offers
         SET title = ?, offer_percentage = ?, description = ?, icon = ?, status = ?, show_in_header = ?
         WHERE id = ?`,
        [title, percentage, description, icon, status, showInHeader ? 1 : 0, id],
      );
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Offer not found." });
      }
      const [rows] = await pool.execute(
        `SELECT id, title, offer_percentage, description, icon, status, show_in_header, created_at, updated_at
         FROM offers WHERE id = ? LIMIT 1`,
        [id],
      );
      return response.json({ offer: serializeOffer(rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/offers/:id/header", requireSettingsAuth, async (request, response, next) => {
    try {
      const id = parsePositiveId(request.params.id);
      if (!id) return response.status(400).json({ message: "Invalid offer ID." });
      const showInHeader = Boolean(request.body?.show_in_header);
      const [result] = await pool.execute(
        "UPDATE offers SET show_in_header = ? WHERE id = ?",
        [showInHeader ? 1 : 0, id],
      );
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Offer not found." });
      }
      const [rows] = await pool.execute(
        `SELECT id, title, offer_percentage, description, icon, status, show_in_header, created_at, updated_at
         FROM offers WHERE id = ? LIMIT 1`,
        [id],
      );
      return response.json({ offer: serializeOffer(rows[0]) });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/offers/:id", requireSettingsAuth, async (request, response, next) => {
    try {
      const id = parsePositiveId(request.params.id);
      if (!id) return response.status(400).json({ message: "Invalid offer ID." });
      const [result] = await pool.execute("DELETE FROM offers WHERE id = ?", [id]);
      if (result.affectedRows === 0) {
        return response.status(404).json({ message: "Offer not found." });
      }
      return response.json({ deleted: true, id });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createAdminSettingsRouter;
