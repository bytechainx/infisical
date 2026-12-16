import { useEffect, useId, useState } from "react";
import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Badge,
  Button,
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldLabel,
  Input
} from "@app/components/v3";
import { useUser } from "@app/context";
import { usePopUp } from "@app/hooks";
import { useInvalidateCache } from "@app/hooks/api";
import { useGetInvalidatingCacheStatus } from "@app/hooks/api/admin/queries";
import { CacheType } from "@app/hooks/api/admin/types";

export const CachingPageForm = () => {
  const { mutateAsync: invalidateCache } = useInvalidateCache();
  const { user } = useUser();

  const [type, setType] = useState<CacheType | null>(null);
  const [shouldPoll, setShouldPoll] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const confirmationInputId = useId();

  const {
    data: invalidationStatus,
    isFetching,
    refetch
  } = useGetInvalidatingCacheStatus(shouldPoll);
  const isInvalidating = Boolean(
    isSubmitting || (shouldPoll && (isFetching || invalidationStatus))
  );

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "invalidateCache"
  ] as const);

  const handleInvalidateCacheSubmit = async () => {
    if (!type || isInvalidating) return;

    setIsSubmitting(true);
    try {
      await invalidateCache({ type });
      createNotification({
        text: `已开始使 ${type} 缓存失效`,
        type: "success"
      });
      setShouldPoll(true);
      setConfirmation("");
      handlePopUpClose("invalidateCache");
    } catch {
      // MutationCache reports request errors globally; keep the dialog and confirmation available.
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (isInvalidating) return;

    if (shouldPoll) {
      setShouldPoll(false);
      createNotification({
        text: "已成功使缓存失效",
        type: "success"
      });
    }
  }, [isInvalidating, shouldPoll]);

  useEffect(() => {
    refetch().then((v) => setShouldPoll(v.data || false));
  }, []);

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            密钥缓存
            {isInvalidating && (
              <Badge variant="danger">
                <RefreshCwIcon className="animate-spin" />
                正在使缓存失效
              </Badge>
            )}
          </CardTitle>
          <CardDescription className="max-w-xl">
            加密密钥缓存涵盖系统中存储的所有密钥，并为频繁访问的凭据提供临时、安全的存储位置。
          </CardDescription>
          <CardAction>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmation("");
                setType(CacheType.SECRETS);
                handlePopUpOpen("invalidateCache");
              }}
              isDisabled={!user.superAdmin || isInvalidating}
            >
              使密钥缓存失效
            </Button>
          </CardAction>
        </CardHeader>
      </Card>
      <AlertDialog
        open={popUp.invalidateCache.isOpen}
        onOpenChange={(isOpen) => {
          if (isSubmitting && !isOpen) return;
          handlePopUpToggle("invalidateCache", isOpen);
          if (!isOpen) setConfirmation("");
        }}
      >
        <AlertDialogContent>
          <form
            className="contents"
            onSubmit={(event) => {
              event.preventDefault();
              handleInvalidateCacheSubmit().catch(() => undefined);
            }}
          >
            <AlertDialogHeader className="text-left">
              <AlertDialogTitle>使失效 {type} 缓存吗？</AlertDialogTitle>
              <AlertDialogDescription>
                此操作为永久性操作，可能需要几分钟才能完成。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <Field>
              <FieldLabel htmlFor={confirmationInputId}>输入 confirm 以继续</FieldLabel>
              <Input
                id={confirmationInputId}
                name={confirmationInputId}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="new-password"
                data-1p-ignore
                data-lpignore="true"
                spellCheck={false}
              />
            </Field>
            <Alert variant="danger" className="items-center [&>svg]:translate-y-0">
              <TriangleAlertIcon />
              <AlertDescription className="text-current">此操作不可撤销。</AlertDescription>
            </Alert>
            <AlertDialogFooter>
              <AlertDialogCancel isDisabled={isSubmitting}>取消</AlertDialogCancel>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                isPending={isSubmitting}
                isDisabled={confirmation !== "confirm" || isInvalidating}
              >
                使缓存失效
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
