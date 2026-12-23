import { useMutation, useQuery } from "@tanstack/react-query";
import {
  booksFile,
  booksSummary,
  type BooksFile,
  type BooksQuery,
  type BooksSummary,
} from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * AMPM's books over some days, for its accountant (architecture §10, D-343): what they come to, and the Excel file.
 * RESTRICTED-FINANCE: the server answers Finance and the Super Admin, and notes each look and each file.
 */

export const BOOKS_QUERY_KEY = ["projects-admin", "books"] as const;

const booksPath = ({ from, to }: BooksQuery, file = ""): string =>
  `/projects-admin/books${file}?${new URLSearchParams({ from, to }).toString()}`;

/**
 * What the books of these days come to. Any payment changes them, so they are read again each time, and never shown for
 * other days while they load.
 *
 *   const { data } = useBooks({ from: "2026-04-01", to: "2027-03-31" });
 */
export function useBooks(days: BooksQuery) {
  const api = useApiClient();
  return useQuery<BooksSummary>({
    queryKey: [...BOOKS_QUERY_KEY, days.from, days.to],
    queryFn: ({ signal }) => api.get(booksPath(days), booksSummary, signal),
    staleTime: 0,
  });
}

/**
 * The Excel file of these days, as base64.
 *
 *   useBooksFile().mutate(days, { onSuccess: ({ fileName, workbook }) => downloadWorkbook(fileName, workbook) });
 */
export function useBooksFile() {
  const api = useApiClient();
  return useMutation<BooksFile, Error, BooksQuery>({
    mutationFn: (days) => api.get(booksPath(days, "/export"), booksFile),
  });
}
