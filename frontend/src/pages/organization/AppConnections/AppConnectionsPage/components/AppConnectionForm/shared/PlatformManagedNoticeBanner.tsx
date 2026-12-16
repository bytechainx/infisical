import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";

export const PlatformManagedNoticeBanner = () => (
  <Alert variant="warning" className="mb-4">
    <AlertTitle>平台托管凭据</AlertTitle>
    <AlertDescription>
      此应用连接的凭据由 Infisical 托管，无法更新。
    </AlertDescription>
  </Alert>
);
