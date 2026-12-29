import { useLocation, type ParsedLocation } from "@tanstack/react-router";
import type { ComponentPropsWithRef } from "react";
import { entryKey, entryPosition } from "../history";
import { returnEntryAttribute } from "./focus";

function selectEntryKey(location: ParsedLocation) {
  return entryKey(location.state);
}

function selectEntryPosition(location: ParsedLocation) {
  return entryPosition(location.state);
}

export function useEntryPosition() {
  return useLocation({ select: selectEntryPosition });
}

interface ReturnListProps extends ComponentPropsWithRef<"ol"> {
  ready: boolean;
}

export function ReturnList(props: ReturnListProps) {
  const { ready, ...list } = props;
  const key = useLocation({ select: selectEntryKey });
  return <ol {...list} {...{ [returnEntryAttribute]: ready ? key : undefined }} />;
}
