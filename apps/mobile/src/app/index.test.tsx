import { waitFor } from "@testing-library/react-native";
import { renderRoute } from "@/test/helpers/renderRoute.tsx";
import LaunchRouter from "./index.tsx";
import WelcomeScreen from "./welcome.tsx";
import HomeScreen from "./home.tsx";
import { services } from "@/services/container.ts";
import { AuthError, type Session } from "@/services/contracts/auth.ts";
import { MockAuthService } from "@/test/fakes/authService.ts";

const auth = services.auth as unknown as MockAuthService;
auth.__setLatencyMs(0);

const savedSession: Session = {
  userId: "user-1",
  email: "asha.kumar@gmail.com",
  fullName: "Asha Kumar",
  accessToken: "old-access-token",
  refreshToken: "old-refresh-token",
  keepSignedIn: true,
};

function renderLaunch() {
  return renderRoute({ index: LaunchRouter, welcome: WelcomeScreen, home: HomeScreen }, { initialUrl: "/" });
}

beforeEach(async () => {
  auth.__reset();
  await services.sessionStorage.save(savedSession);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await services.sessionStorage.clear();
});

describe("LaunchRouter with a saved session", () => {
  it("opens Home when the saved session is restored", async () => {
    jest.spyOn(services.auth, "restoreSession").mockResolvedValue(undefined);
    const utils = await renderLaunch();
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
  });

  it("opens the signed-out screens and forgets the session when the server rejects it", async () => {
    // A refresh token the server no longer accepts, or an account that was deleted.
    jest.spyOn(services.auth, "restoreSession").mockRejectedValue(new AuthError("unknown", "Something went wrong. Try again."));
    const utils = await renderLaunch();
    await waitFor(() => expect(utils.getPathname()).toBe("/welcome"));
    expect(await services.sessionStorage.load()).toBeNull();
  });

  it("keeps the saved session and opens Home when there is only no signal", async () => {
    jest.spyOn(services.auth, "restoreSession").mockRejectedValue(new AuthError("network", "Cue can't reach the server."));
    const utils = await renderLaunch();
    await waitFor(() => expect(utils.getPathname()).toBe("/home"));
    expect(await services.sessionStorage.load()).not.toBeNull();
  });
});
