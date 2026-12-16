import { faWarning } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Link } from "@tanstack/react-router";

import { useOrganization } from "@app/context";
import { useImplicitProjectId } from "@app/hooks";
import { useCertManagerInstanceState } from "@app/hooks/api/certManagerInstance";

export const CertManagerInstanceBanner = () => {
  const projectId = useImplicitProjectId();
  const { currentOrg } = useOrganization();
  const { data, isPending } = useCertManagerInstanceState();

  if (isPending || !data || !data.isMultiInstance) return null;

  const activeProject = data.projects.find((p) => p.id === data.activeProjectId);
  const isViewingActive = activeProject?.id === projectId;

  return (
    <div className="flex w-full items-start gap-x-2 border-b border-warning/50 bg-warning/30 px-4 py-2 text-sm text-warning">
      <FontAwesomeIcon icon={faWarning} className="mt-0.5 shrink-0 text-base text-warning" />
      {isViewingActive ? (
        <p>
          这是您组织的活跃项目。后续所有工作请使用该项目。{" "}
          <Link
            to="/organizations/$orgId/projects/cert-manager/product-settings"
            params={{ orgId: currentOrg.id }}
            className="underline underline-offset-2 hover:text-warning"
          >
            管理项目
          </Link>
        </p>
      ) : (
        <p>
          您正在查看旧版证书管理项目。{" "}
          {activeProject ? (
            <Link
              to="/organizations/$orgId/projects/cert-manager/$projectId/$"
              params={{ orgId: currentOrg.id, projectId: activeProject.id, _splat: "overview" }}
              reloadDocument
              className="underline underline-offset-2 hover:text-warning"
            >
              切换到当前活跃项目 →
            </Link>
          ) : (
            <a
              href="https://infisical.com/docs/documentation/platform/pki/migration"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-warning"
            >
              迁移指南
            </a>
          )}
        </p>
      )}
    </div>
  );
};
