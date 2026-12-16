import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from "@app/components/v3";
import { useRevokeMySessions } from "@app/hooks/api";

import { SessionsTable } from "./SessionsTable";

export const SessionsSection = () => {
  const [isRevokeAllOpen, setIsRevokeAllOpen] = useState(false);
  const { mutateAsync, isPending } = useRevokeMySessions();

  const onRevokeAllSessionsClick = async () => {
    try {
      await mutateAsync();
      setIsRevokeAllOpen(false);
      window.location.href = "/login";
    } catch {
      // MutationCache.onError handles the error notification.
    }
  };

  return (
    <>
      <Card className="gap-0 overflow-hidden p-0">
        <CardHeader className="p-6">
          <CardTitle className="font-alliance">会话</CardTitle>
          <CardDescription>
            查看有权访问您账户的浏览器和 CLI 会话。
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          <SessionsTable />
        </CardContent>
        <CardFooter className="min-h-8 justify-end border-t border-neutral/15 bg-neutral/5 p-4">
          <Button variant="neutral" size="sm" onClick={() => setIsRevokeAllOpen(true)}>
            在所有设备上退出登录
          </Button>
        </CardFooter>
      </Card>

      <AlertDialog
        open={isRevokeAllOpen}
        onOpenChange={(open) => !isPending && setIsRevokeAllOpen(open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要在所有设备退出登录吗？</AlertDialogTitle>
            <AlertDialogDescription>
              这将使您的账户从所有浏览器和 CLI（包括当前会话）中退出登录。您将需要重新登录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel isDisabled={isPending}>取消</AlertDialogCancel>
            <AlertDialogAction
              isPending={isPending}
              onClick={(event) => {
                event.preventDefault();
                onRevokeAllSessionsClick();
              }}
            >
              在所有设备上退出登录
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
