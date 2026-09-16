// jest-expo's preset already mocks most native Expo modules. Anything that
// still needs a manual mock lives in src/test/mocks/ and is wired up per
// test file, not globally, so each test is explicit about which native
// surface it depends on.
//
// AsyncStorage is the one exception: it has no native module under Jest at
// all (not even a jest-expo default), and it's a transitive import of
// src/services/container.ts — which every screen under src/app/ imports —
// so mocking it per-test-file would mean repeating this in nearly every
// screen test. jest.mock here is still scoped to this one module.
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
