"use client";
import React, {
  createContext,
  useContext,
  useState,
  ReactElement,
  ReactNode,
  useMemo,
} from "react";
import { Box, Dialog, IconButton, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

interface ModalContextType {
  openName: string;
  open: (name: string) => void;
  closeModal: () => void;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export const useModal = () => {
  const context = useContext(ModalContext);
  if (!context) throw new Error("Modal.* must be used within <Modal />");
  return context;
};

interface ModalProps {
  children: ReactNode;
  openName?: string;
  onOpenChange?: (name: string) => void;
}

export const Modal = ({ children, openName, onOpenChange }: ModalProps) => {
  const [localName, setLocalName] = useState("");

  // Ferestrele existente își păstrează starea locală. Părintele poate controla deschiderea.
  const value = useMemo(() => {
    const open = onOpenChange ?? setLocalName;
    return {
      openName: openName ?? localName,
      open,
      closeModal: () => open(""),
    };
  }, [openName, localName, onOpenChange]);

  return (
    <ModalContext.Provider value={value}>{children}</ModalContext.Provider>
  );
};

// --- SUB-COMPONENTE ---

const Trigger = ({
  children,
  opens: opensWindowName,
}: {
  children: ReactElement<{ onClick?: React.MouseEventHandler }>;
  opens: string;
}) => {
  const { open } = useModal();
  return React.cloneElement(children, {
    onClick: (e) => {
      children.props.onClick?.(e);
      open(opensWindowName);
    },
  });
};

type ModalWidth = "xs" | "sm" | "md" | "lg" | "xl";

const Content = ({
  children,
  name,
  maxWidth = "sm",
  titleId,
  scrollable = false,
  disableClose = false,
}: {
  children: ReactNode;
  name: string;
  maxWidth?: ModalWidth;
  titleId?: string;
  scrollable?: boolean;
  disableClose?: boolean;
}) => {
  const { openName, closeModal } = useModal();

  const isOpen = openName === name;

  return (
    <Dialog
      aria-labelledby={titleId}
      open={isOpen}
      onClose={disableClose ? undefined : closeModal}
      maxWidth={maxWidth}
      fullWidth
    >
      <Box
        className={
          scrollable
            ? "bg-white rounded-lg overflow-auto"
            : "bg-white rounded-lg overflow-hidden"
        }
      >
        {children}
      </Box>
    </Dialog>
  );
};

const Header = ({
  children,
  title,
  titleId,
  hideClose = false,
}: {
  children?: ReactNode;
  titleId?: string;
  hideClose?: boolean;
  title: string;
}) => {
  const { closeModal } = useModal();
  return (
    <Box className="flex flex-col justify-between px-4 pt-4 border-b border-gray-100 bg-gray-50">
      <Box className="flex w-[100%] justify-between px-4">
        <Typography
          id={titleId}
          variant="h5"
          className="text-lg font-semibold text-gray-800"
        >
          {title}
        </Typography>
        {!hideClose && (
          <IconButton
            aria-label="Închide fereastra"
            onClick={closeModal}
            size="small"
            className="hover:bg-gray-100"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Box>

      {children}
    </Box>
  );
};

const Body = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <Box className={`p-4 text-sm text-gray-600 ${className}`}>{children}</Box>
);

const Actions = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <Box
    className={`flex items-center justify-end gap-2 p-4 bg-gray-50 ${className}`}
  >
    {children}
  </Box>
);

interface WindowProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  maxWidth?: ModalWidth;
  children: ReactNode;
  actions: ReactNode;
}

// Fără onClose, nici Escape, nici clicul pe fundal nu întrerup o operație în curs.
function ModalWindow({
  open,
  onClose,
  title,
  maxWidth,
  children,
  actions,
}: WindowProps) {
  const titleId = React.useId();
  return (
    <Modal
      openName={open ? "window" : ""}
      onOpenChange={(name) => {
        if (!name) onClose?.();
      }}
    >
      <Content name="window" titleId={titleId} scrollable maxWidth={maxWidth}>
        <Header title={title} titleId={titleId} hideClose={!onClose} />
        <Body>{children}</Body>
        <Actions className="flex-wrap">{actions}</Actions>
      </Content>
    </Modal>
  );
}

Modal.Window = ModalWindow;
Modal.Trigger = Trigger;
Modal.Header = Header;
Modal.Body = Body;
Modal.Actions = Actions;
Modal.Content = Content;

export default Modal;
