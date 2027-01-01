import { useLocalSearchParams, useRouter } from "expo-router";
import { fireEvent, screen } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";

import { renderPages } from "../../test/router";
import { ENQUIRY_ID, page, routedFetch, workspaceRoutes } from "./consultancy-admin.test-utils";
import { ProposalEditorScreen } from "./proposal-editor-screen";
import { proposalEditorHref } from "./queue-filter";

const EDITOR = `/enquiries/${ENQUIRY_ID}/proposal`;

/** The enquiry the proposal is written for, with the way to its page. */
function Enquiry() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Pressable onPress={() => router.push(proposalEditorHref(id))}>
      <Text>Write a proposal</Text>
    </Pressable>
  );
}

function Editor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProposalEditorScreen enquiryId={id} proposalId={undefined} />;
}

const PAGES = { "enquiries/[id]/index": Enquiry, "enquiries/[id]/proposal": Editor };
const answers = { ...workspaceRoutes(), "GET /consultancy-admin/proposals": () => page([]) };

const open = (initialUrl: string) =>
  renderPages(PAGES, { initialUrl, fetchImpl: routedFetch(answers) });
const back = () => fireEvent.press(screen.getByRole("button", { name: /’s request$/ }));
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

describe("ProposalEditorScreen: leaving", () => {
  it("goes straight back while nothing is unsaved", async () => {
    const app = await open(`/enquiries/${ENQUIRY_ID}`);
    await fireEvent.press(screen.getByText("Write a proposal"));
    await screen.findByTestId("proposal-client-total");
    expect(app.getPathname()).toBe(EDITOR);
    await back();
    expect(app.getPathname()).toBe(`/enquiries/${ENQUIRY_ID}`);
  });

  it("goes to the enquiry when it was opened by its address", async () => {
    const app = await open(EDITOR);
    await screen.findByTestId("proposal-client-total");
    await back();
    expect(app.getPathname()).toBe(`/enquiries/${ENQUIRY_ID}`);
  });

  it("asks before what is written is lost", async () => {
    const app = await open(EDITOR);
    await fireEvent.changeText(await screen.findByTestId("proposal-client-total"), "1850000");
    await back();
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    await press("Stay here");
    expect(app.getPathname()).toBe(EDITOR);
    expect(screen.getByTestId("proposal-client-total")).toHaveDisplayValue("1850000");
    await back();
    await press("Leave it");
    expect(app.getPathname()).toBe(`/enquiries/${ENQUIRY_ID}`);
  });
});
