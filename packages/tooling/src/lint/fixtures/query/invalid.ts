import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/preact-query";
import { useEffect } from "preact/hooks";

export function useFilm(id: number) {
  const film = useQuery({ queryKey: ["film"], queryFn: () => Promise.resolve(id) });
  const { data, ...status } = useQuery({
    queryKey: ["credits", id],
    queryFn: () => Promise.resolve(id),
  });

  useEffect(() => {
    console.log(film);
  }, [film]);

  return { data, status };
}

export function useFilmPages() {
  return useInfiniteQuery({
    queryKey: ["film-pages"],
    initialPageParam: 1,
    getNextPageParam: (page: number) => page + 1,
    queryFn: ({ pageParam }: { pageParam: number }) => Promise.resolve(pageParam),
  });
}

export function usePinFilm() {
  return useMutation({
    mutationFn: (id: number) => Promise.resolve(id),
    onError: () => console.log("Could not pin film"),
    onMutate: (id: number) => console.log("Pinning film", id),
  });
}
