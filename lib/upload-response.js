export function getStoredFileUrl(responseBody) {
  if (!responseBody || typeof responseBody !== 'object') return null;
  return responseBody.stored_path || responseBody.url || responseBody.downloadUrl || responseBody.link || null;
}
