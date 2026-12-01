import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/preact-query";
import { useEffect } from "preact/hooks";

export function useFilm(id: number) {
  const { data: film } = useQuery({ queryKey: ["film", id], queryFn: () => Promise.resolve(id) });
  const { data, isPending } = useQuery({
    queryKey: ["credits", id],
    queryFn: () => Promise.resolve(id),
  });

  useEffect(() => {
    console.log(film);
  }, [film]);

  return { data, isPending };
}

export function useFilmPages() {
  return useInfiniteQuery({
    queryKey: ["film-pages"],
    initialPageParam: 1,
    queryFn: ({ pageParam }: { pageParam: number }) => Promise.resolve(pageParam),
    getNextPageParam: (page: number) => page + 1,
  });
}

export function usePinFilm() {
  return useMutation({
    mutationFn: (id: number) => Promise.resolve(id),
    onMutate: (id: number) => console.log("Pinning film", id),
    onError: () => console.log("Could not pin film"),
  });
}
