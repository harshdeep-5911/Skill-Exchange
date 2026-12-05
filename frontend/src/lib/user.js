// Helpers for showing member data.
const IMAGE_RE = /\.(jpe?g|png|gif|webp|avif)(\?.*)?$|res\.cloudinary\.com\/.+\/image\/upload\/(?!.*\.pdf$)/i;

export const isImageUrl = (url = "") => IMAGE_RE.test(url);

// Older profiles stored the photo in "portfolio"; use it as the photo if that's the case.
export function photoOf(person) {
  if (!person) return "";
  if (person.profilePicture && !person.profilePicture.includes("default-avatar")) return person.profilePicture;
  return isImageUrl(person.portfolio) ? person.portfolio : "";
}

// A portfolio link worth showing: a real link that isn't just the profile photo.
export const portfolioLink = (person) =>
  person?.portfolio && !isImageUrl(person.portfolio) ? person.portfolio : "";
