// services/adminUploadService.ts
import { isAxiosError } from "axios";
import { apiClient } from "./api";

export interface UploadResponse {
  success: boolean;
  url: string;
  filename: string;
  size?: number;
  mimetype?: string;
  storageProvider?: string;
}

export const AdminUploadService = {
  /**
   * Uploads an image file for categories, products, or campaigns.
   * Only the server holds the storage key, so every upload goes through it. If the
   * image was not stored permanently this throws a message that can be shown as is.
   */
  async uploadImage(file: File, folder = "categories"): Promise<UploadResponse> {
    // 1. Client-side MIME validation
    const allowedMime = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/gif",
      "image/svg+xml",
    ];
    if (!allowedMime.includes(file.type)) {
      throw new Error("Invalid file type. Please upload a valid image (PNG, JPG, WEBP, GIF, SVG).");
    }

    // 2. Client-side size limit (0MB min, 10MB max)
    const maxSize = 10 * 1024 * 1024;

    if (file.size > maxSize) {
      throw new Error(`Image size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the maximum allowed limit of 10MB.`);
    }

    const formData = new FormData();
    formData.append("file", file);

    let data: UploadResponse;
    try {
      const res = await apiClient.post<UploadResponse>(
        `/admin/upload?type=${folder}&minSizeMb=0&maxSizeMb=10`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          keepPageOnExpiredLogin: folder === "products",
        }
      );
      data = res.data;
    } catch (err) {
      // The product form has its own message for an expired login
      if (isAxiosError(err) && err.response?.status === 401) throw err;
      const response = isAxiosError(err) ? err.response : undefined;
      if (!response) {
        throw new Error(
          "The image could not be uploaded, so nothing was saved. Check your internet connection and try again."
        );
      }
      // The live server hides the details of its own errors, so they are worded here
      if (response.status >= 500) {
        throw new Error(
          "Image storage is not working right now, so nothing was saved. Please try again. If it keeps happening, check the Supabase key on the server."
        );
      }
      throw new Error(response.data?.message || "The image was not accepted, so nothing was saved.");
    }

    // An older server may answer with its own temporary disk, which is wiped on every deploy
    if (!data?.success || !data.url || data.storageProvider === "local") {
      throw new Error("The image could not be stored, so nothing was saved. Please try again.");
    }
    return data;
  },
};

export default AdminUploadService;
