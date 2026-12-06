import type { TFunction } from "i18next";
import toast from "react-hot-toast";

export async function copyText(text: string, label: string, t: TFunction) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    toast.error(t("common.copy_failed"));
    return false;
  }
  toast.success(t("common.copy_success", { label }));
  return true;
}
