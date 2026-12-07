const playerTimeZone = "Asia/Jakarta";

export function calculatePlayerAge(birthDate: Date, currentDate = new Date()): number | null {
  if (Number.isNaN(birthDate.getTime()) || Number.isNaN(currentDate.getTime())) return null;

  const todayParts = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "numeric",
    timeZone: playerTimeZone,
    year: "numeric",
  }).formatToParts(currentDate);
  const today = Object.fromEntries(todayParts.map(({ type, value }) => [type, Number(value)]));
  const birthYear = birthDate.getUTCFullYear();
  const birthMonth = birthDate.getUTCMonth() + 1;
  const birthDay = birthDate.getUTCDate();
  let age = today.year - birthYear;

  if (today.month < birthMonth || (today.month === birthMonth && today.day < birthDay)) age -= 1;
  return age >= 0 ? age : null;
}

export function formatPlayerBirthDate(birthDate: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: playerTimeZone,
  }).format(birthDate);
}
