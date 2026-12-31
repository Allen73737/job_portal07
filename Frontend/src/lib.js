const CURRENCY = /[₹$€£]|\b(inr|usd|eur|gbp|rs)\b/i;

/** Salaries are free text: keep a stated currency, otherwise assume rupees. */
export function formatSalary(salary) {
  const s = String(salary ?? '').trim();
  if (!s) return 'Salary not listed';
  if (/^\d+$/.test(s)) return `₹${Number(s).toLocaleString('en-IN')}`;
  if (CURRENCY.test(s) || !/\d/.test(s)) return s;
  return `₹${s}`;
}

/** First number in a salary, so "5,00,000 - 8,00,000" counts as 5,00,000. */
export const salaryNumber = (salary) => Number(String(salary ?? '').match(/\d[\d,]*/)?.[0].replace(/,/g, '') || 0);

export function formatDate(value) {
  const d = new Date(value);
  return value && !isNaN(d) ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set';
}

export function timeAgo(value) {
  const d = new Date(value);
  if (!value || isNaN(d)) return '';
  const days = Math.floor((Date.now() - d) / 86400000);
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  return days < 30 ? `${days} days ago` : formatDate(value);
}

export const jobType = (job) => job.type || job.jobType || 'Full Time';
