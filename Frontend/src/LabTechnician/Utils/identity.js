import { resolveMediaUrl } from "../../utils/media";

function firstValue(...values) {
  return values.find((value) => typeof value === "string" && value.trim())?.trim() || "";
}

export function getLabTechnicianIdentity(user) {
  const fullName = [
    firstValue(user?.first_name, user?.firstName),
    firstValue(user?.last_name, user?.lastName),
  ].filter(Boolean).join(" ");
  const name = firstValue(user?.full_name, user?.fullName, fullName, user?.name, user?.username) || "Lab Technician";
  const role = firstValue(user?.role) || "lab technician";
  const nameParts = name.split(/\s+/).filter(Boolean);
  const initials = (nameParts.length > 1
    ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`
    : name.slice(0, 2)).toUpperCase();

  return {
    name,
    email: firstValue(user?.email, user?.official_email, user?.officialEmail, user?.personal_email, user?.personalEmail),
    roleLabel: role.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    initials: initials || "LT",
    avatarUrl: resolveMediaUrl(firstValue(user?.profile_image, user?.profileImage, user?.avatar)),
  };
}
