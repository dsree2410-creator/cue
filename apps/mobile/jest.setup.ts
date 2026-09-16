// jest-expo's preset already mocks most native Expo modules. Anything that
// still needs a manual mock lives in src/test/mocks/ and is wired up per
// test file, not globally, so each test is explicit about which native
// surface it depends on.
