export const MB = 1024 * 1024;
export const MAX_FILE_BYTES = 5 * MB;
export const MAX_PERSON_BYTES = 10 * MB;
export const MAX_FILES_PER_DOCUMENT = 10;
export const MAX_OCR_PAGES = 20;
export const READ_TIMEOUT_MS = 5 * 60 * 1000;
/** Below this OCR confidence (0-100) a page counts as unreadable. */
export const MIN_CONFIDENCE = 65;
/** One OCR try on one page. A normal page takes 2 to 5 seconds. */
export const OCR_TRY_MS = 25_000;
/** Uploads are deleted automatically after 30 days. */
export const KEEP_MINUTES = 30 * 24 * 60;
/** Every word of a date in a photo needs this much confidence to be used without asking. Measured: sharp 95+, a misread word 86. */
export const MIN_DATE_CONFIDENCE = 90;
/** Upload limits. Convex's Free plan reads and stores 1 GB of files a month, shared with the website itself, so uploads get less than half. */
export const PERSON_DAILY_UPLOADS = 20;
export const EVERYONE_DAILY_UPLOADS = 100;
export const MONTHLY_MB = 450;
