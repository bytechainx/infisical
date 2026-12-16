import { ReactNode } from "react";
import { faCheck, faClockRotateLeft } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

type Props = {
  activeCredentials: ReactNode;
  inactiveCredentials?: ReactNode;
};

export const ViewRotationGeneratedCredentialsDisplay = ({
  activeCredentials,
  inactiveCredentials
}: Props) => {
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="w-full border-b border-border-control">
          <span className="text-sm text-foreground">
            <FontAwesomeIcon icon={faCheck} className="mr-1.5 text-success" />
            当前凭据
          </span>
        </div>
        <p className="text-sm text-label">
          当前映射到轮换密钥的活动凭据集。
        </p>
        <div className="flex flex-col gap-x-8 gap-y-2 rounded-sm border border-border-control bg-surface-hover p-2">
          {activeCredentials}
        </div>
      </div>
      {inactiveCredentials && (
        <div className="flex flex-col gap-2">
          <div className="w-full border-b border-border-control">
            <span className="text-sm text-foreground">
              <FontAwesomeIcon icon={faClockRotateLeft} className="mr-1.5 text-warning" />
              已停用凭据
            </span>
          </div>
          <p className="text-sm text-label">
            将在下一个轮换周期中吊销的已停用凭据集。
          </p>
          <div className="flex flex-col gap-x-8 gap-y-2 rounded-sm border border-border-control bg-surface-hover p-2">
            {inactiveCredentials}
          </div>
        </div>
      )}
    </>
  );
};
