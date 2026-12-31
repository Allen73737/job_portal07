export const STATUS_NAMES = { applied: 'New', shortlisted: 'Shortlisted', 'interview scheduled': 'Interview', hired: 'Hired', rejected: 'Rejected' };
export const statusOf = (a) => (STATUS_NAMES[a.status] ? a.status : 'applied');

/** Where an applicant can go from here. Hired and rejected are final; a booked interview can't be un-booked. */
export const nextStatuses = (a) => ({
  applied: ['shortlisted', 'interview scheduled', 'hired', 'rejected'],
  shortlisted: ['applied', 'interview scheduled', 'hired', 'rejected'],
  'interview scheduled': ['hired', 'rejected'],
}[statusOf(a)] || []);
