export function passwordForDate(date = new Date()) {
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  const hourSum = Number(hour[0]) + Number(hour[1]);
  const minuteSum = Number(minute[0]) + Number(minute[1]);
  return `${minuteSum}_${hourSum}`;
}

export function isValidPassword(value, now = new Date()) {
  if (typeof value !== 'string') return false;
  const current = passwordForDate(now);
  const previous = passwordForDate(new Date(now.getTime() - 60_000));
  return value.trim() === current || value.trim() === previous;
}
