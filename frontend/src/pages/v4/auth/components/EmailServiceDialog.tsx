import { Button } from "@infisical/cipher/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";

type Props = { open: boolean; onOpenChange: (open: boolean) => void };

export const EmailServiceDialog = ({ open, onOpenChange }: Props) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle
          badges={
            <DocumentationLink
              href="https://infisical.com/docs/self-hosting/configuration/envars#email-service"
              subject="email service configuration"
            />
          }
        >
          未配置邮件服务
        </DialogTitle>
        <DialogDescription>
          必须由实例管理员配置邮件服务提供商后，才能执行此操作。
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">关闭</Button>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
