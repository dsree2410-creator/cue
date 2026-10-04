import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import EmergencyContactScreen from "./emergencyContact.tsx";
import SettingsScreen from "./settings.tsx";
import { emergencyContactCopy as copy } from "@/copy/index.ts";
import { services } from "@/services/container.ts";

const priya = { name: "Priya", relationship: "sister", phoneE164: "+919812345678" };
const ravi = { name: "Ravi", relationship: "brother", phoneE164: "+919800000000" };
const asha = { name: "Asha", relationship: "friend", phoneE164: "+919811111111" };
const dev = { name: "Dev", relationship: "neighbour", phoneE164: "+919822222222" };

function renderEmergencyContact() {
  return renderRoute({ emergencyContact: EmergencyContactScreen, settings: SettingsScreen }, { initialUrl: "/emergencyContact" });
}

async function fillForm(c: { name: string; relationship: string; phoneE164: string }) {
  await fireEvent.changeText(screen.getByLabelText(copy.nameLabel), c.name);
  await fireEvent.changeText(screen.getByLabelText(copy.relationshipLabel), c.relationship);
  await fireEvent.changeText(screen.getByLabelText(copy.phoneLabel), c.phoneE164);
}

async function saved() {
  return (await services.emergencyContact.listContacts()).map((c) => [c.priority, c.name]);
}

describe("EmergencyContactScreen (PS7: up to four, in priority order)", () => {
  beforeEach(async () => {
    await services.emergencyContact.saveContacts([priya]);
  });

  it("lists the saved contacts with their priority", async () => {
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Priya · sister")).toBeTruthy());
    expect(screen.getByText(copy.priority(1))).toBeTruthy();
    expect(screen.getByLabelText(copy.rowLabel(1, "Priya", "sister", "+919812345678"))).toBeTruthy();
  });

  it("adds a contact as the next priority and stays on the screen", async () => {
    const utils = await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Priya · sister")).toBeTruthy());
    await fillForm(ravi);
    await fireEvent.press(screen.getByText(copy.add));
    await waitFor(() => expect(screen.getByText("Ravi · brother")).toBeTruthy());
    expect(await saved()).toEqual([
      [1, "Priya"],
      [2, "Ravi"],
    ]);
    expect(utils.getPathname()).toBe("/emergencyContact");
    // The form is cleared for the next one.
    expect(screen.getByLabelText(copy.nameLabel).props.value).toBe("");
  });

  it("rejects an empty name and an invalid phone number", async () => {
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Priya · sister")).toBeTruthy());
    await fillForm({ ...ravi, name: "" });
    await fireEvent.press(screen.getByText(copy.add));
    expect(screen.getByText(copy.errors.nameRequired)).toBeTruthy();
    await fillForm({ ...ravi, phoneE164: "not-a-phone" });
    await fireEvent.press(screen.getByText(copy.add));
    expect(screen.getByText(copy.errors.phoneInvalid)).toBeTruthy();
    expect(await saved()).toEqual([[1, "Priya"]]);
  });

  it("reorders priorities with move up and move down", async () => {
    await services.emergencyContact.saveContacts([priya, ravi, asha]);
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Asha · friend")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText(copy.moveUpLabel("Asha")));
    await waitFor(async () =>
      expect(await saved()).toEqual([
        [1, "Priya"],
        [2, "Asha"],
        [3, "Ravi"],
      ]),
    );
    await fireEvent.press(screen.getByLabelText(copy.moveDownLabel("Priya")));
    await waitFor(async () =>
      expect(await saved()).toEqual([
        [1, "Asha"],
        [2, "Priya"],
        [3, "Ravi"],
      ]),
    );
    // The first can't move up, the last can't move down.
    expect(screen.queryByLabelText(copy.moveUpLabel("Asha"))).toBeNull();
    expect(screen.queryByLabelText(copy.moveDownLabel("Ravi"))).toBeNull();
  });

  it("edits a contact in place, keeping its priority", async () => {
    await services.emergencyContact.saveContacts([priya, ravi]);
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Ravi · brother")).toBeTruthy());
    await fireEvent.press(screen.getByLabelText(copy.editLabel("Priya")));
    expect(screen.getByText(copy.editHeading("Priya"))).toBeTruthy();
    expect(screen.getByLabelText(copy.phoneLabel).props.value).toBe("+919812345678");
    await fireEvent.changeText(screen.getByLabelText(copy.phoneLabel), "+919899999999");
    await fireEvent.press(screen.getByText(copy.update));
    await waitFor(async () => expect((await services.emergencyContact.listContacts())[0]!.phoneE164).toBe("+919899999999"));
    expect(await saved()).toEqual([
      [1, "Priya"],
      [2, "Ravi"],
    ]);
  });

  it("removes a contact and closes the gap in priorities", async () => {
    await services.emergencyContact.saveContacts([priya, ravi, asha]);
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Ravi · brother")).toBeTruthy());
    await fireEvent.press(screen.getByLabelText(copy.removeLabel("Priya")));
    await waitFor(async () =>
      expect(await saved()).toEqual([
        [1, "Ravi"],
        [2, "Asha"],
      ]),
    );
  });

  it("allows at most four contacts", async () => {
    await services.emergencyContact.saveContacts([priya, ravi, asha, dev]);
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Dev · neighbour")).toBeTruthy());
    expect(screen.getByText(copy.full(4))).toBeTruthy();
    expect(screen.queryByText(copy.add)).toBeNull();
  });

  it("says so when saving fails, and keeps the list as it was", async () => {
    await renderEmergencyContact();
    await waitFor(() => expect(screen.getByText("Priya · sister")).toBeTruthy());
    jest.spyOn(services.emergencyContact, "saveContacts").mockRejectedValueOnce(new Error("offline"));
    await fillForm(ravi);
    await fireEvent.press(screen.getByText(copy.add));
    await waitFor(() => expect(screen.getByText(copy.saveFailed)).toBeTruthy());
    expect(screen.queryByText("Ravi · brother")).toBeNull();
  });
});
