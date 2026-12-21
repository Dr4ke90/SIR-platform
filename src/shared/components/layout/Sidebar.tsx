"use client";
import { useState } from "react";
import {
  Box,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  useMediaQuery,
} from "@mui/material";
import {
  Menu as MenuIcon,
  ChevronLeft as ChevronLeftIcon,
} from "@mui/icons-material";
import type { ReactNode } from "react";

interface SidebarProps<T extends string> {
  title: string;
  items: { text: string; value: T; icon: ReactNode; disabled?: boolean }[];
  selected: string;
  onSelect: (value: T) => void;
  defaultExpanded?: boolean;
}

// Starea de pliere aparține meniului, iar selecția este controlată de modul.
export default function Sidebar<T extends string>({
  title,
  items,
  selected,
  onSelect,
  defaultExpanded = false,
}: SidebarProps<T>) {
  // Pe ecrane înguste meniul se deschide peste tabel, fără să îi reducă lățimea.
  const compact = useMediaQuery("(max-width: 760px)");
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isExpanded = compact ? mobileOpen : expanded;

  return (
    <Box className="relative shrink-0" sx={{ width: compact ? 64 : undefined }}>
      {compact && mobileOpen && (
        <Box
          aria-hidden
          onClick={() => setMobileOpen(false)}
          sx={{
            position: "fixed",
            inset: 0,
            bgcolor: "rgba(15,23,42,0.2)",
            zIndex: 1199,
          }}
        />
      )}
      <Box
        sx={
          compact
            ? {
                position: "absolute",
                top: 0,
                left: 0,
                bottom: 0,
                zIndex: 1200,
                width: mobileOpen ? "min(270px, 90vw)" : 64,
                overflowY: "auto",
              }
            : undefined
        }
        className={`min-h-full shrink-0 bg-blue-100 text-slate-900 flex flex-col p-2 border-r border-blue-200 transition-all duration-300 ease-in-out ${
          isExpanded ? "w-64" : "w-20"
        }`}
      >
        <Box
          className={`flex items-center mb-4 p-2 ${
            isExpanded ? "justify-between" : "justify-center"
          }`}
        >
          {isExpanded && (
            <span className="font-bold text-slate-900 text-lg tracking-wide truncate">
              {title}
            </span>
          )}
          <IconButton
            aria-label={isExpanded ? "Restrânge meniul" : "Extinde meniul"}
            aria-expanded={isExpanded}
            onClick={() =>
              compact ? setMobileOpen(!mobileOpen) : setExpanded(!expanded)
            }
            className="text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {isExpanded ? <ChevronLeftIcon /> : <MenuIcon />}
          </IconButton>
        </Box>

        <List
          component="nav"
          aria-label={title}
          disablePadding
          className="flex-1 space-y-1"
        >
          {items.map((item) => {
            const isSelected = selected === item.value;

            return (
              <ListItem key={item.value} disablePadding className="block">
                <Tooltip
                  title={
                    item.disabled
                      ? item.text + " · în pregătire"
                      : !isExpanded
                        ? item.text
                        : ""
                  }
                  placement="right"
                  arrow
                >
                  <span className="block w-full">
                    <ListItemButton
                      aria-label={
                        item.disabled
                          ? item.text + " (în pregătire)"
                          : item.text
                      }
                      aria-current={isSelected ? "page" : undefined}
                      disabled={item.disabled}
                      selected={isSelected}
                      sx={{
                        borderRadius: 2,
                        minHeight: 48,
                        px: isExpanded ? 1.5 : 0,
                        justifyContent: isExpanded ? "flex-start" : "center",
                        "& .MuiListItemIcon-root": { minWidth: 0 },
                        "&.Mui-selected, &.Mui-selected:hover": {
                          bgcolor: "primary.main",
                          color: "white",
                        },
                        "&.Mui-selected .MuiListItemIcon-root": {
                          color: "inherit",
                        },
                      }}
                      onClick={() => {
                        setMobileOpen(false);
                        onSelect(item.value);
                      }}
                      className={`min-h-[48px] rounded-xl transition-colors ${
                        isExpanded
                          ? "justify-start px-3"
                          : "justify-center px-0"
                      }`}
                    >
                      <ListItemIcon
                        className={`min-w-0 ${isExpanded ? "mr-4" : "mr-0"}`}
                      >
                        {item.icon}
                      </ListItemIcon>

                      <ListItemText
                        primary={item.text}
                        className={`whitespace-nowrap transition-opacity duration-300 ${
                          isExpanded ? "block opacity-100" : "hidden opacity-0"
                        }`}
                      />
                    </ListItemButton>
                  </span>
                </Tooltip>
              </ListItem>
            );
          })}
        </List>
      </Box>
    </Box>
  );
}
