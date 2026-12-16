import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Stack } from "@infisical/cipher/ui/layout";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { SettingsCard } from "@infisical/cipher/ui/settings-card";
import { Spinner } from "@infisical/cipher/ui/spinner";

import { PageTitle } from "@app/components/PageTitle";
import { CacheType } from "@app/hooks/api/admin/types";

import { saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";

export const CachingPage = () => {
  const admin = useV4Adapter("admin");
  const invalidateCache = admin.useInvalidateCache();
  const { user } = useV4Session();
  const [type, setType] = useState<CacheType | null>(null);
  const [open, setOpen] = useState(false);
  const [shouldPoll, setShouldPoll] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { data: status, isFetching, refetch } = admin.useCacheInvalidationStatus(shouldPoll);
  const invalidating = submitting || (shouldPoll && (isFetching || Boolean(status)));

  useEffect(() => {
    if (invalidating || !shouldPoll) return;
    setShouldPoll(false);
    saved("Successfully invalidated cache");
  }, [invalidating, shouldPoll]);

  useEffect(() => {
    refetch()
      .then((result) => setShouldPoll(result.data || false))
      .catch(() => undefined);
  }, []);

  const submit = async () => {
    if (!type || invalidating) return;
    setSubmitting(true);
    try {
      await invalidateCache.mutateAsync({ type });
      saved(`Began invalidating ${type} cache`);
      setShouldPoll(true);
      setOpen(false);
    } catch {
      // The global mutation error handler reports the failure; the dialog stays open to retry.
    } finally {
      setSubmitting(false);
    }
  };

  let disabledReason: string | undefined;
  if (!user.superAdmin) disabledReason = "Only server admins can invalidate the cache";
  else if (invalidating) disabledReason = "The cache is being invalidated";

  return (
    <Stack gap={24}>
      <PageTitle title="缓存" />
      <PageHeader title="缓存" />
      <SettingsCard
        tone="danger"
        title="密钥缓存"
        description="系统中所有密钥的加密临时存储，用于频繁访问的凭据。"
        hint={
          invalidating ? (
            <>
              <Spinner />
              正在使缓存失效
            </>
          ) : undefined
        }
        actions={
          <Button
            variant="destructive"
            size="sm"
            disabledReason={disabledReason}
            onClick={() => {
              setType(CacheType.SECRETS);
              setOpen(true);
            }}
          >
            使密钥缓存失效
          </Button>
        }
      />
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent
          tone="danger"
          icon="alert"
          confirmText="使失效"
          pending={submitting}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要使 ${type} 缓存失效吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              此操作为永久性操作，可能需要几分钟才能完成。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              asChild
              disabled={invalidating}
              onClick={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <Button variant="destructive" loading={submitting}>
                使缓存失效
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Stack>
  );
};
