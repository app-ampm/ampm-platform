import { fireEvent, renderWithProviders, screen, waitFor } from "../test/render";
import { SearchField } from "./search-field";

describe("SearchField", () => {
  it("passes the words on once, when typing pauses, without the spaces around them", async () => {
    const onSearch = jest.fn();
    await renderWithProviders(<SearchField label="Search leads" onSearch={onSearch} />);
    onSearch.mockClear();
    const field = screen.getByLabelText("Search leads");
    await fireEvent.changeText(field, "ro");
    await fireEvent.changeText(field, " rohit ");
    expect(onSearch).not.toHaveBeenCalled();
    await waitFor(() => expect(onSearch).toHaveBeenCalledTimes(1));
    expect(onSearch).toHaveBeenCalledWith("rohit");
  });

  it("clears the search when it is emptied", async () => {
    const onSearch = jest.fn();
    await renderWithProviders(<SearchField label="Search leads" onSearch={onSearch} />);
    await fireEvent.changeText(screen.getByLabelText("Search leads"), "rohit");
    await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith("rohit"));
    await fireEvent.changeText(screen.getByLabelText("Search leads"), "");
    await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith(""));
  });
});
