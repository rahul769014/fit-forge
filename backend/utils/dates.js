export function addMonths(startDate, months) {
  const base = new Date(startDate);
  const targetYear = base.getUTCFullYear();
  const targetMonthIndex = base.getUTCMonth() + months;
  const day = base.getUTCDate();

  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonthIndex + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return new Date(
    Date.UTC(
      targetYear,
      targetMonthIndex,
      clampedDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
      base.getUTCMilliseconds()
    )
  );
}
