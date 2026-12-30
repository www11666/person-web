import { isProjectCoverSource } from "./project-cover";
import { projectSchema } from "./validators";

test.each(["/uploads/owner/cover.jpg", "https://example.com/cover.jpg"])(
  "accepts a renderable project cover at %s",
  coverImage => {
    expect(isProjectCoverSource(coverImage)).toBe(true);
    expect(projectSchema.safeParse({ title: "Example", description: "Example", coverImage }).success).toBe(true);
  },
);

test.each(["cover.jpg", "//example.com/cover.jpg", "https://[invalid", "http://example.com/cover.jpg"])(
  "rejects an unsupported project cover at %s",
  coverImage => {
    expect(isProjectCoverSource(coverImage)).toBe(false);
    expect(projectSchema.safeParse({ title: "Example", description: "Example", coverImage }).success).toBe(false);
  },
);

test("keeps the project cover optional", () => {
  const project = { title: "Example", description: "Example" };
  expect(projectSchema.safeParse(project).success).toBe(true);
  expect(projectSchema.safeParse({ ...project, coverImage: "" }).success).toBe(true);
});
