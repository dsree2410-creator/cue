import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import EmergencyContactScreen from "./emergencyContact.tsx";
import SettingsScreen from "./settings.tsx";
import { emergencyContactCopy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";

function renderEmergencyContact() {
  return renderRoute({ emergencyContact: EmergencyContactScreen, settings: SettingsScreen }, { initialUrl: "/emergencyContact" });
}

describe("EmergencyContactScreen", () => {
  it("pre-fills the seeded emergency contact", async () => {
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByDisplayValue("Priya")).toBeTruthy());
    expect(screen.getByDisplayValue("sister")).toBeTruthy();
    expect(screen.getByDisplayValue("+919812345678")).toBeTruthy();
  });

  it("rejects an empty name", async () => {
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByDisplayValue("Priya")).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText(emergencyContactCopy.nameLabel), "");
    await fireEvent.press(screen.getByText(emergencyContactCopy.save));
    expect(screen.getByText(emergencyContactCopy.errors.nameRequired)).toBeTruthy();
  });

  it("rejects an invalid phone number", async () => {
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByDisplayValue("Priya")).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText(emergencyContactCopy.phoneLabel), "not-a-phone");
    await fireEvent.press(screen.getByText(emergencyContactCopy.save));
    expect(screen.getByText(emergencyContactCopy.errors.phoneInvalid)).toBeTruthy();
  });

  it("saves the contact and returns to settings", async () => {
    const utils = await renderEmergencyContact();
    await waitFor(() => expect(screen.getByDisplayValue("Priya")).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText(emergencyContactCopy.nameLabel), "Ravi");
    await fireEvent.changeText(screen.getByLabelText(emergencyContactCopy.relationshipLabel), "brother");
    await fireEvent.changeText(screen.getByLabelText(emergencyContactCopy.phoneLabel), "+919800000000");
    await fireEvent.press(screen.getByText(emergencyContactCopy.save));
    await waitFor(() => expect(utils.getPathname()).toBe("/settings"));
    expect(await services.emergencyContact.getContact()).toEqual({ name: "Ravi", relationship: "brother", phoneE164: "+919800000000" });
  });
});
