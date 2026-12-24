import { tryOnPhaseCopy } from "@mybarber/shared/morf-tryon-job";

describe("tryOnPhaseCopy", () => {
  it("shows queue position when waiting", () => {
    const copy = tryOnPhaseCopy({
      status: "queued",
      phase: "waiting",
      queue_position: 3,
    });
    expect(copy.title).toBe("Navbatda");
    expect(copy.hint).toContain("3");
  });

  it("prefers server message", () => {
    const copy = tryOnPhaseCopy({
      status: "processing",
      message: "Runware ishlayapti",
    });
    expect(copy.title).toBe("Runware ishlayapti");
  });
});