/**
 * The number people see for a patient: the hospital's own number (from the paper book or the
 * system's suggestion), or the generated MRN for an older record that has none. The MRN stays
 * the system's own identifier underneath.
 */
export function patientNumber(patient: { mrn: string; hospital_number?: string | null }): string {
  return patient.hospital_number || patient.mrn;
}
