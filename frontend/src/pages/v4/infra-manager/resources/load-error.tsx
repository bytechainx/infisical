import { Alert } from "@infisical/cipher/ui/alert";

export const InfraLoadError = ({ message }: { message?: string | null }) =>
  message ? (
    <Alert tone="bad" title="无法加载此项目的基础设施数据">
      {message}
    </Alert>
  ) : null;
