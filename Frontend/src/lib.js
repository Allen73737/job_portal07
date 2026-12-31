const CURRENCY = /[₹$€£]|\b(inr|usd|eur|gbp|rs)\b/i;

/** Salaries are free text: keep a stated currency, otherwise assume rupees. */
export function formatSalary(salary) {
  const s = String(salary ?? '').trim();
  if (!s) return 'Salary not listed';
  if (/^\d+$/.test(s)) return `₹${Number(s).toLocaleString('en-IN')}`;
  if (CURRENCY.test(s) || !/\d/.test(s)) return s;
  return `₹${s}`;
}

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

/** Whether people can still apply. */
export const isJobOpen = (job) => !job.closed && (!job.deadline || job.deadline >= new Date().toISOString().slice(0, 10));

export const jobType = (job) => job.type || job.jobType || 'Full Time';

/** A profile photo needs few pixels: makes it at most 512 wide or tall, as WebP where the browser can. */
export async function shrinkPhoto(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 512 / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
  return blob && blob.size < file.size ? new File([blob], 'photo', { type: blob.type }) : file;
}
