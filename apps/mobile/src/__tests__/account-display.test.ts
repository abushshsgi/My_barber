import { formatAccountEmail, isSyntheticAccountEmail } from "../lib/account-display";

describe("account-display", () => {
  it("hides synthetic phone emails", () => {
    expect(isSyntheticAccountEmail("user@phone.mysaloon.local")).toBe(true);
    expect(formatAccountEmail("user@phone.mysaloon.local", "Empty")).toBe("");
  });

  it("shows real emails", () => {
    expect(formatAccountEmail("user@gmail.com", "Empty")).toBe("user@gmail.com");
  });
});