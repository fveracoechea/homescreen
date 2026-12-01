import { useQuery, type UseQueryResult } from "@tanstack/preact-query";

function useFilmResult(): UseQueryResult<number> {
  return useQuery({ queryKey: ["film"], queryFn: () => Promise.resolve(1) });
}

export function useFilm() {
  const { data, ...status } = useFilmResult();
  return { data, status };
}

export function useMissingFilm() {
  return useQuery({ queryKey: ["missing-film"], queryFn: () => Promise.resolve(undefined) });
}
