import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { ComplaintAutocomplete } from "../ComplaintAutocomplete";
import { searchComplaints } from "@/lib/api/complaint-master";

vi.mock("@/lib/api/complaint-master", () => ({
  searchComplaints: vi.fn(),
}));

const headacheRow = {
  id: "c-1",
  name: "Headache",
  synonyms: ["cephalgia"],
  category: "pain" as const,
  created_at: "",
  updated_at: "",
};

const shoulderPainRow = {
  id: "c-2",
  name: "Shoulder pain",
  synonyms: [],
  category: "pain" as const,
  created_at: "",
  updated_at: "",
};

describe("ComplaintAutocomplete", () => {
  beforeEach(() => {
    vi.mocked(searchComplaints).mockImplementation(async (_token, query) => {
      const q = query.toLowerCase();
      if (q.includes("shoulder")) {
        return {
          success: true,
          data: { results: [shoulderPainRow] },
          meta: { timestamp: "", requestId: "" },
        };
      }
      if (q.includes("head") || q === "he") {
        return {
          success: true,
          data: { results: [headacheRow] },
          meta: { timestamp: "", requestId: "" },
        };
      }
      return {
        success: true,
        data: { results: [] },
        meta: { timestamp: "", requestId: "" },
      };
    });
  });

  it("shows suggestions and calls onSelect", async () => {
    const onSelect = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-name"
        value="he"
        onChange={() => {}}
        onSelect={onSelect}
        token="test-token"
      />,
    );

    fireEvent.focus(screen.getByRole("combobox"));

    await waitFor(() => {
      expect(screen.getByText("Headache")).toBeInTheDocument();
    });

    fireEvent.mouseDown(screen.getByText("Headache"));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Headache", category: "pain" }),
    );
  });

  it("allows free-text without selecting", () => {
    const onChange = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-name"
        value=""
        onChange={onChange}
        token="test-token"
      />,
    );

    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "Custom complaint" },
    });
    expect(onChange).toHaveBeenCalledWith("Custom complaint");
  });

  it("calls onCommit with free text when Enter is pressed and search finds nothing", async () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="Custom complaint"
        onChange={onChange}
        onCommit={onCommit}
        token="test-token"
      />,
    );

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });

    await waitFor(() => {
      expect(onCommit).toHaveBeenCalledWith({
        source: "freeText",
        name: "Custom complaint",
      });
    });
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("adds the typed words on Enter, even with a match in the list", async () => {
    const onCommit = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="he"
        onChange={() => {}}
        onCommit={onCommit}
        token="test-token"
      />,
    );
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => {
      expect(screen.getByText("Headache")).toBeInTheDocument();
    });
    expect(screen.getByRole("option")).toHaveAttribute("aria-selected", "false");
    // Resting the mouse on a row is not a choice.
    fireEvent.mouseEnter(screen.getByRole("option"));

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith({ source: "freeText", name: "he" });
  });

  it("uses a suggestion only when it was picked with the arrow keys", async () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="he"
        onChange={onChange}
        onCommit={onCommit}
        token="test-token"
      />,
    );
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => {
      expect(screen.getByText("Headache")).toBeInTheDocument();
    });

    // Down, then up again: back to the typed words.
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(screen.getByRole("option")).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(screen.getByRole("option")).toHaveAttribute("aria-selected", "false");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onCommit).toHaveBeenCalledWith({
      source: "master",
      complaint: expect.objectContaining({ name: "Headache", category: "pain" }),
      rawText: "he",
    });
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("drops the highlight when the words change", async () => {
    const props = {
      inputId: "complaint-capture",
      onChange: () => {},
      onCommit: vi.fn(),
      token: "test-token",
    };
    const { rerender } = render(<ComplaintAutocomplete {...props} value="he" />);
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => {
      expect(screen.getByText("Headache")).toBeInTheDocument();
    });
    fireEvent.keyDown(input, { key: "ArrowDown" });

    rerender(<ComplaintAutocomplete {...props} value="head" />);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(props.onCommit).toHaveBeenCalledWith({ source: "freeText", name: "head" });
  });

  it("leaves Enter to a Hindi keyboard that is still writing a word", () => {
    const onCommit = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="बुख"
        onChange={() => {}}
        onCommit={onCommit}
        token="test-token"
      />,
    );
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter", isComposing: true });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("looks up only the part it is told to", async () => {
    const onCommit = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="fever, he"
        searchText="he"
        onChange={() => {}}
        onCommit={onCommit}
        token="test-token"
      />,
    );
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => {
      expect(screen.getByText("Headache")).toBeInTheDocument();
    });
    fireEvent.mouseDown(screen.getByText("Headache"));
    expect(onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ source: "master", rawText: "he" }),
    );
  });

  it("without onCommit, Enter and leaving the box only say the name is finished", async () => {
    const onChange = vi.fn();
    const onSelect = vi.fn();
    const onFinish = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-name"
        value="he"
        onChange={onChange}
        onSelect={onSelect}
        onFinish={onFinish}
        token="test-token"
      />,
    );
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => {
      expect(screen.getByText("Headache")).toBeInTheDocument();
    });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.blur(input);
    expect(onFinish).toHaveBeenCalledTimes(2);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("adds the typed words at once, without waiting for the search", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="pain in shoulder"
        onChange={onChange}
        onCommit={onCommit}
        token="test-token"
        debounceMs={500}
      />,
    );

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });

    expect(onCommit).toHaveBeenCalledWith({
      source: "freeText",
      name: "pain in shoulder",
    });
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("asks for one card on Shift+Enter", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="pain in shoulder"
        onChange={onChange}
        onCommit={onCommit}
        token="test-token"
        debounceMs={500}
      />,
    );

    vi.mocked(searchComplaints).mockClear();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter", shiftKey: true });

    expect(onCommit).toHaveBeenCalledWith({
      source: "freeText",
      name: "pain in shoulder",
      oneCard: true,
    });
    expect(onChange).toHaveBeenCalledWith("");
    expect(searchComplaints).not.toHaveBeenCalled();
  });

  it("uses the usual version once it is picked", async () => {
    const onCommit = vi.fn();
    const onSelectExtra = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="he"
        onChange={() => {}}
        onCommit={onCommit}
        extraOptions={[
          {
            id: "headache-moderate",
            label: "Headache · moderate · + photophobia, nausea",
            badge: "Most frequent",
          },
        ]}
        onSelectExtra={onSelectExtra}
        token="test-token"
      />,
    );

    fireEvent.focus(screen.getByRole("combobox"));

    await waitFor(() => {
      expect(screen.getByTestId("complaint-combo-option")).toBeInTheDocument();
    });

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    expect(onSelectExtra).toHaveBeenCalledWith("headache-moderate");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("clears an extra option without committing", async () => {
    const onSelectExtra = vi.fn();
    const onClearExtra = vi.fn();
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="he"
        onChange={() => {}}
        extraOptions={[
          {
            id: "headache-moderate",
            label: "Headache · moderate · + photophobia, nausea",
            badge: "Most frequent",
          },
        ]}
        onSelectExtra={onSelectExtra}
        onClearExtra={onClearExtra}
        token="test-token"
      />,
    );

    fireEvent.focus(screen.getByRole("combobox"));
    await waitFor(() => {
      expect(screen.getByTestId("complaint-combo-clear")).toBeInTheDocument();
    });
    fireEvent.mouseDown(screen.getByTestId("complaint-combo-clear"));
    expect(onClearExtra).toHaveBeenCalledWith("headache-moderate");
    expect(onSelectExtra).not.toHaveBeenCalled();
  });

  it("renders the suggestion listbox in a body portal with fixed positioning", async () => {
    render(
      <ComplaintAutocomplete
        inputId="complaint-capture"
        value="he"
        onChange={() => {}}
        token="test-token"
      />,
    );

    fireEvent.focus(screen.getByRole("combobox"));

    await waitFor(() => {
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    });

    const listbox = screen.getByRole("listbox");
    expect(listbox.parentElement).toBe(document.body);
    expect(listbox).toHaveStyle({ position: "fixed" });
  });
});
