/** Whether this device can hand the file to other apps, such as Mail. */
export const canShareFile = (file: File) =>
  typeof navigator.canShare === 'function' &&
  navigator.canShare({ files: [file] });

/** Opens the share menu. Returns false if the user closed it again. */
export async function shareFile(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return false;
    }
    throw error;
  }
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download a moment later.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60_000);
}

/** 1234 → "2 KB" */
export function formatFileSize(bytes: number): string {
  return bytes < 1_000_000
    ? `${Math.max(1, Math.ceil(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;
}
