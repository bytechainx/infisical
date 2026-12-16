import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

import { createNotification } from "@app/components/notifications";
import { IconButton } from "@app/components/v3";
import { ConfirmationAlertDialog } from "@app/components/v3/platform";
import { useGetPkiCollectionById, useRemoveItemFromPkiCollection } from "@app/hooks/api";
import { PkiItemType } from "@app/hooks/api/pkiCollections/constants";
import { usePopUp } from "@app/hooks/usePopUp";

import { AddPkiCollectionItemModal } from "./AddPkiCollectionItemModal";
import { PkiCollectionItemsTable } from "./PkiCollectionItemsTable";

type Props = {
  collectionId: string;
  type: PkiItemType;
};

export const PkiCollectionItemsSection = ({ collectionId, type }: Props) => {
  const { data: pkiCollection } = useGetPkiCollectionById(collectionId);
  const { mutateAsync: removeItemFromPkiCollection } = useRemoveItemFromPkiCollection();

  const { popUp, handlePopUpOpen, handlePopUpClose, handlePopUpToggle } = usePopUp([
    "deletePkiCollectionItem",
    "addPkiCollectionItem"
  ] as const);

  const onRemovePkiCollectionItemSubmit = async (itemId: string) => {
    try {
      await removeItemFromPkiCollection({
        itemId,
        collectionId
      });

      createNotification({
        text: "已成功从 PKI 集合中移除条目",
        type: "success"
      });

      handlePopUpClose("deletePkiCollectionItem");
    } catch (err) {
      console.error(err);
    }
  };

  const sectionName = type === PkiItemType.CA ? "Certificate Authorities" : "Certificates";

  return pkiCollection ? (
    <div className="w-full rounded-lg border border-border-control bg-surface-base p-4">
      <div className="flex items-center justify-between border-b border-border-emphasis pb-4">
        <h3 className="text-lg font-normal text-foreground">{sectionName}</h3>
        <IconButton
          aria-label={`添加到 ${sectionName.toLowerCase()}`}
          variant="ghost"
          onClick={() => {
            handlePopUpOpen("addPkiCollectionItem");
          }}
        >
          <FontAwesomeIcon icon={faPlus} />
        </IconButton>
      </div>
      <div className="py-4">
        <PkiCollectionItemsTable
          type={type}
          collectionId={collectionId}
          handlePopUpOpen={handlePopUpOpen}
        />
      </div>
      <AddPkiCollectionItemModal
        collectionId={collectionId}
        type={type}
        popUp={popUp}
        handlePopUpToggle={handlePopUpToggle}
      />
      <ConfirmationAlertDialog
        isOpen={popUp.deletePkiCollectionItem.isOpen}
        title={`确定要从集合 ${pkiCollection.name} 中移除此项吗？`}
        description="此操作不可逆。"
        onOpenChange={(isOpen) => handlePopUpToggle("deletePkiCollectionItem", isOpen)}
        confirmKey="confirm"
        onConfirm={() => {
          const popupData = popUp?.deletePkiCollectionItem?.data as {
            itemId: string;
          };

          return onRemovePkiCollectionItemSubmit(popupData.itemId);
        }}
      />
    </div>
  ) : (
    <div />
  );
};
