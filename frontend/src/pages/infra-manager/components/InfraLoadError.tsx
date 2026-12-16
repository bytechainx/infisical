import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";

export const InfraLoadError = ({ message }: { message?: string | null }) =>
  message ? (
    <Alert variant="danger">
      <AlertTitle>无法加载此项目的基础设施数据</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : null;
