// src/pages/Home.tsx

import { useState, useCallback, useMemo, useSyncExternalStore } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";

// Components
import { HomeSearchSection } from "./Home/HomeSearchSection";
import { SearchHelpModal } from "../components/SearchHelpModal";
import { NameListView } from "../components/NameListView"; // 🚀

// Hooks & Services
import { useNameRecords } from "../hooks/useEnsData";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { parseAndClassifyInputs } from "../utils/parseInputs";
import { tryCanonicalLabel } from "../utils/labels";
import { fetchLabels } from "../services/graph/fetchLabels";
import {
  getFullUserData,
  subscribeUserData,
  bulkAddToHome,
  bulkRemoveFromHome,
} from "../services/storage/userStore";

// Types
import type { NameRecord } from "../types/ensNames";
import type { DeleteSelection } from "../components/NameTable/types";

export const Home = () => {
  const { t } = useTranslation();
  useDocumentTitle("Home");

  const userData = useSyncExternalStore(subscribeUserData, getFullUserData);
  const resolvedLabels = useMemo(
    () =>
      userData.homeList
        .filter((label) => tryCanonicalLabel(label) !== null)
        .sort(
          (a, b) =>
            (userData.metadata[b]?.createdAt || 0) -
            (userData.metadata[a]?.createdAt || 0),
        ),
    [userData],
  );
  const invalidStoredNames = useMemo(
    () =>
      [
        ...new Set([...userData.homeList, ...Object.keys(userData.metadata)]),
      ].filter((label) => tryCanonicalLabel(label) === null).length,
    [userData],
  );
  const [inputValue, setInputValue] = useState("");
  const [isResolving, setIsResolving] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const {
    data: mergedRecords,
    isLoading: isLoadingRecords,
    loadingLabels,
    ownerLoadingLabels,
    historyUnavailable,
    failedQueries,
    isError: queryFailed,
    refetch,
  } = useNameRecords(resolvedLabels);

  const hasContent = resolvedLabels.length > 0;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isResolving || !inputValue.trim()) return;

    setIsResolving(true);
    try {
      const classified = parseAndClassifyInputs(inputValue);
      const fetchedLabels = await fetchLabels(classified);

      if (fetchedLabels.length > 0) {
        let result;
        try {
          result = await bulkAddToHome(fetchedLabels);
        } catch (error) {
          console.error("保存名称失败:", error);
          toast.error(t("storage.save_failed"));
          return;
        }

        const { added, skipped } = result;
        if (skipped) {
          toast(t("home.toast.skipped_invalid", { added, skipped }), {
            icon: "ℹ️",
          });
        } else if (!added) {
          toast(t("home.toast.all_exist"), { icon: "👌" });
        } else {
          toast.success(t("home.toast.add_success", { count: added }));
        }
        if (added) {
          setInputValue((current) => (current === inputValue ? "" : current));
        }
      } else {
        toast(t("home.toast.no_valid"), { icon: "🤔" });
      }
    } catch (error) {
      console.error("解析失败:", error);
      toast.error(t("home.toast.parse_error"));
    } finally {
      setIsResolving(false);
    }
  };

  const handleBatchDelete = useCallback(
    async (selection: DeleteSelection) => {
      if (selection === "all" && !window.confirm(t("home.toast.clear_confirm")))
        return;
      try {
        await bulkRemoveFromHome(selection);
        toast.success(t("home.toast.delete_success"));
      } catch {
        toast.error(t("storage.save_failed"));
      }
    },
    [t],
  );
  const handleDelete = (record: NameRecord) =>
    void handleBatchDelete([record.label]);

  return (
    <div className="max-w-7xl mx-auto lg:px-4 relative min-h-[85vh] flex flex-col">
      <HomeSearchSection
        hasContent={hasContent}
        inputValue={inputValue}
        isResolving={isResolving}
        onInputChange={setInputValue}
        onSubmit={() => handleSubmit()}
        onOpenHelp={() => setIsHelpOpen(true)}
      />

      {(invalidStoredNames > 0 || userData.metadataConflicts) && (
        <div
          role="alert"
          className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          {invalidStoredNames > 0 && (
            <p>
              {t("storage.invalid_names_preserved", {
                count: invalidStoredNames,
              })}
            </p>
          )}
          {userData.metadataConflicts && (
            <p>{t("storage.conflicts_preserved")}</p>
          )}
        </div>
      )}

      {hasContent && (
        <div className="flex-1 animate-in fade-in slide-in-from-bottom-8 duration-700 fill-mode-forwards pb-20">
          <NameListView
            historyUnavailable={historyUnavailable}
            failedQueries={failedQueries}
            queryFailed={queryFailed}
            onRetry={() => void refetch()}
            records={mergedRecords}
            isLoading={isLoadingRecords}
            loadingLabels={loadingLabels}
            ownerLoadingLabels={ownerLoadingLabels}
            viewStateKey="home"
            showCollectionTags={true}
            isOwnerColumnReadOnly={false}
            allowAddToHome={false} // Home 不需要添加到 Home
            onDelete={handleDelete}
            onBatchDelete={handleBatchDelete}
          />
        </div>
      )}

      <SearchHelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />
    </div>
  );
};
