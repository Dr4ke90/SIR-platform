import Link from "next/link";
import {
  Inventory2Outlined,
  ShoppingCartOutlined,
  SwapHorizRounded,
  GroupsOutlined,
  AccountTreeOutlined,
  AdminPanelSettingsOutlined,
  ArrowForwardRounded,
} from "@mui/icons-material";
import type { ModuleId } from "@/config/navigation/navigation.types";

const icons = {
  inventory: Inventory2Outlined,
  procurement: ShoppingCartOutlined,
  movements: SwapHorizRounded,
  hr: GroupsOutlined,
  organization: AccountTreeOutlined,
  admin: AdminPanelSettingsOutlined,
};

interface ItemCardProps {
  id: ModuleId;
  label: string;
  href: string;
  description: string;
}

export default function ItemCard({
  id,
  label,
  href,
  description,
}: ItemCardProps) {
  const Icon = icons[id];
  return (
    <Link
      href={href}
      className="group flex min-h-44 w-full flex-col rounded-2xl border border-blue-200 bg-blue-50 p-5 text-slate-900 shadow-sm transition hover:border-blue-400 hover:shadow-md focus-visible:outline-2 focus-visible:outline-blue-600 sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)]"
    >
      <div className="mb-5 flex items-center justify-between text-blue-800">
        <span className="rounded-xl bg-blue-100 p-2">
          <Icon fontSize="large" />
        </span>
        <ArrowForwardRounded className="transition-transform group-hover:translate-x-1" />
      </div>
      <span className="text-xl font-semibold">{label}</span>
      <span className="mt-1 text-sm text-slate-600">{description}</span>
    </Link>
  );
}
