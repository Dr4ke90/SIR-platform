// Păstrăm fereastra pentru excepțiile unui cont individual.
import type { ComponentProps } from "react";
import { PermissionsEditor } from "./PermissionsEditor";

type Props = Required<ComponentProps<typeof PermissionsEditor>>;

export function PermissionsModal(props: Props) {
  return <PermissionsEditor {...props} />;
}
