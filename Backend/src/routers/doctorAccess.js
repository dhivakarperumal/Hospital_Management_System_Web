const jwt = require("jsonwebtoken");

function requireDoctor(request, response, next) {
  const [scheme, token] = (request.get("authorization") || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return response.status(401).json({ message: "Sign in to access doctor patient records." });
  }
  try {
    request.auth = jwt.verify(token, process.env.JWT_SECRET);
    if (String(request.auth.role || "").trim().toLowerCase() !== "doctor" || !request.auth.user_id) {
      return response.status(403).json({ message: "Doctor access is required." });
    }
    return next();
  } catch {
    return response.status(401).json({ message: "The access token is invalid or expired." });
  }
}

module.exports = { requireDoctor };
