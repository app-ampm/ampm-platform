import type { ReactElement } from "react";
import { ApiProvider, createQueryClient } from "@ampm/api-client";

/*
 * What a page with upload fields needs around it in a test: the API client (each field resolves its
 * photos' thumbnails against it and holds its remove and caption calls). Imported by tests only.
 */

/** The API's base in tests. */
export const TEST_API_BASE = "https://api.example.test";

/**
 * `element` under a provider of the API with a fresh query client, as the form's layout provides it,
 * answering through `fetchImpl` when a test gives one.
 *
 *   renderToStaticMarkup(withApi(<FactSheetSection editor={editor} site={site} draft={DRAFT} />));
 */
export function withApi(element: ReactElement, fetchImpl?: typeof fetch): ReactElement {
  return (
    <ApiProvider baseUrl={TEST_API_BASE} fetch={fetchImpl} queryClient={createQueryClient()}>
      {element}
    </ApiProvider>
  );
}
