import { EntryType } from "@/features/entries/types/entry.type";
import { useItemsList } from "@/shared/contexts/ItemsListContext";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { useFile } from "@/features/entries/client/contexts/FileContext";

export const useEntryFactory = () => {
  const { user } = useUser();
  const { items } = useItemsList<EquipmentType>();
  const { file: pdfDocument } = useFile();

  const generateFormData = (formValues: EntryType) => {
    const total = items.reduce(
      (acc: number, item: any) => acc + (item.price || 0),
      0,
    );

    const invoiceValues = {
      ...formValues,
      items: items.map((item: any) => item.id),
      filePreview: !!pdfDocument,
      total: total,
      createdBy: user?.id,
      createdAt: new Date(),
    };

    const formData = new FormData();

    if (pdfDocument) {
      formData.append("pdf", pdfDocument);
    }

    formData.append("entry", JSON.stringify(invoiceValues));
    formData.append("items", JSON.stringify(items));

    return formData;
  };

  return generateFormData;
};
