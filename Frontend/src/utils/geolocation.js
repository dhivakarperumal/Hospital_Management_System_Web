export async function fetchCurrentAddressDetails() {
  if (!navigator.geolocation) {
    throw new Error("Geolocation is not supported by this browser.");
  }

  const position = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000,
    });
  }).catch((error) => {
    const messages = {
      1: "Location permission was denied.",
      2: "Your current location is unavailable.",
      3: "Location request timed out.",
    };
    throw new Error(messages[error?.code] || "Unable to get your current location.");
  });

  const latitude = Number(position.coords.latitude.toFixed(7));
  const longitude = Number(position.coords.longitude.toFixed(7));
  const coordinateLabel = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

  const details = {
    latitude,
    longitude,
    address: coordinateLabel,
    city: "",
    district: "",
    state: "",
    country: "",
    pinCode: "",
  };

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&addressdetails=1`,
      { headers: { Accept: "application/json" } },
    );
    if (response.ok) {
      const payload = await response.json();
      const addr = payload?.address || {};
      details.address = payload?.display_name || coordinateLabel;
      details.city = addr.city || addr.town || addr.village || addr.municipality || "";
      details.district = addr.state_district || addr.county || addr.district || "";
      details.state = addr.state || "";
      details.country = addr.country || "";
      details.pinCode = addr.postcode || "";
    }
  } catch {
    // Fall through to secondary reverse geocoder
  }

  if (!details.city || !details.state || !details.pinCode) {
    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`,
      );
      if (response.ok) {
        const payload = await response.json();
        details.city = details.city || payload?.city || payload?.locality || "";
        details.district = details.district || payload?.localityInfo?.administrative?.[2]?.name || "";
        details.state = details.state || payload?.principalSubdivision || "";
        details.country = details.country || payload?.countryName || "";
        details.pinCode = details.pinCode || payload?.postcode || "";
      }
    } catch {
      // Keep coordinates when lookup services are unavailable
    }
  }

  return details;
}
