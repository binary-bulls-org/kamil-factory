import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import ConfirmDialog from "@/components/ConfirmDialog";
import InfusionEditor from "@/components/InfusionEditor";
import RatingPicker from "@/components/RatingPicker";
import ScaleSlider from "@/components/ScaleSlider";
import Seal from "@/components/Seal";
import TagPicker from "@/components/TagPicker";
import TimerRing from "@/components/TimerRing";
import { I18nProvider } from "@/i18n/I18nProvider";

const wrap = (ui, language = "en") => render(<I18nProvider initialLanguage={language}>{ui}</I18nProvider>);

function Controlled({ Component, initial, ...props }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <Component value={value} onChange={setValue} {...props} />
      <output data-testid="value">{JSON.stringify(value)}</output>
    </>
  );
}

describe("Seal", () => {
  it("shows the rating as a stamp", () => {
    wrap(<Seal value={8} />);
    expect(screen.getByRole("img", { name: "Rating 8 of 10" })).toHaveTextContent("8");
  });

  it("shows an empty stamp when not rated", () => {
    wrap(<Seal value={null} />, "pl");
    expect(screen.getByRole("img", { name: "Nie oceniono" })).toHaveClass("seal--empty");
  });
});

describe("RatingPicker", () => {
  it("offers ten values, selects and clears", async () => {
    const user = userEvent.setup();
    wrap(<Controlled Component={RatingPicker} initial={null} label="Overall" />);
    expect(screen.getAllByRole("radio")).toHaveLength(10);
    await user.click(screen.getByRole("radio", { name: "Rating 7 of 10" }));
    expect(screen.getByTestId("value")).toHaveTextContent("7");
    expect(screen.getByRole("radio", { name: "Rating 7 of 10" })).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("radio", { name: "Rating 7 of 10" }));
    expect(screen.getByTestId("value")).toHaveTextContent("null");
  });
});

describe("ScaleSlider", () => {
  it("starts unset and can be cleared", async () => {
    const user = userEvent.setup();
    wrap(<Controlled Component={ScaleSlider} initial={null} label="Aroma" />);
    const slider = screen.getByRole("slider", { name: "Aroma" });
    expect(slider).toHaveAttribute("aria-valuetext", "Not rated");
    expect(screen.getByRole("button", { name: "Clear: Aroma" })).toBeDisabled();
    await user.click(slider);
    expect(screen.getByTestId("value")).toHaveTextContent("5");
    await user.click(screen.getByRole("button", { name: "Clear: Aroma" }));
    expect(screen.getByTestId("value")).toHaveTextContent("null");
  });
});

describe("TagPicker", () => {
  it("toggles flavour notes in the chosen language", async () => {
    const user = userEvent.setup();
    wrap(<Controlled Component={TagPicker} initial={[]} label="Notes" />, "pl");
    await user.click(screen.getByRole("button", { name: "kwiatowa" }));
    await user.click(screen.getByRole("button", { name: "miodowa" }));
    expect(screen.getByTestId("value")).toHaveTextContent('["floral","honey"]');
    await user.click(screen.getByRole("button", { name: "kwiatowa" }));
    expect(screen.getByTestId("value")).toHaveTextContent('["honey"]');
  });
});

describe("InfusionEditor", () => {
  it("adds, edits and removes infusions", async () => {
    const user = userEvent.setup();
    wrap(<Controlled Component={InfusionEditor} initial={[{ seconds: 10, rating: null, note: "" }]} />);
    await user.click(screen.getByRole("button", { name: "+ Add infusion" }));
    expect(screen.getByTestId("value")).toHaveTextContent('[{"seconds":10,"rating":null,"note":""},{"seconds":15,"rating":null,"note":""}]');
    await user.click(screen.getAllByRole("radio", { name: "Rating 6 of 10" })[1]);
    await user.type(screen.getByRole("textbox", { name: "Infusion 2 — Notes" }), "sweet");
    expect(JSON.parse(screen.getByTestId("value").textContent)[1]).toEqual({ seconds: 15, rating: 6, note: "sweet" });
    await user.click(screen.getByRole("button", { name: "Remove infusion 1" }));
    expect(JSON.parse(screen.getByTestId("value").textContent)).toEqual([{ seconds: 15, rating: 6, note: "sweet" }]);
  });

  it("shows a hint when empty", () => {
    wrap(<InfusionEditor value={[]} onChange={() => {}} />);
    expect(screen.getByText("No infusions recorded.")).toBeInTheDocument();
  });
});

describe("ConfirmDialog", () => {
  it("confirms, cancels and closes on Escape", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = wrap(<ConfirmDialog open={false} message="Gone?" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    rerender(
      <I18nProvider initialLanguage="en">
        <ConfirmDialog open message="Gone?" onConfirm={onConfirm} onCancel={onCancel} />
      </I18nProvider>,
    );
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Gone?");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Yes, delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe("TimerRing", () => {
  it("shows the remaining time rounded up", () => {
    render(<TimerRing remaining={14.2} progress={0.3} status="running" label="Infusion 1" hint="Steeping…" />);
    expect(screen.getByTestId("timer-time")).toHaveTextContent("0:15");
    expect(screen.getByText("Steeping…")).toBeInTheDocument();
  });
});
