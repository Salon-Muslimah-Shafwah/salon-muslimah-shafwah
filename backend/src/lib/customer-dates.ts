export function birthDateValue(value: string | null | undefined) {
  return value ? new Date(`${value}T00:00:00Z`) : value;
}

export function customerDto<T extends { dateOfBirth: Date | null }>(customer: T) {
  const { dateOfBirth, ...profile } = customer;
  return { ...profile, dateOfBirth: dateOfBirth?.toISOString().slice(0, 10) ?? null };
}
