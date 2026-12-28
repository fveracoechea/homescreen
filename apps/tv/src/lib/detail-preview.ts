import type { ParsedLocation } from "@tanstack/react-router";

export interface DetailPreview {
  title: string;
  poster: string | null;
}

declare module "@tanstack/history" {
  interface HistoryState {
    detailPreview?: DetailPreview;
  }
}

export function selectDetailPreview(location: ParsedLocation) {
  return location.state.detailPreview;
}

export function isDetailPath(pathname: string) {
  return pathname.startsWith("/movies/") || pathname.startsWith("/tv/");
}
