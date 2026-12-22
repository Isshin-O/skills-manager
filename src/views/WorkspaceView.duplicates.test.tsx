// @vitest-environment jsdom
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { mount, cleanup } from "../test-utils/mount";
import type { ProjectSkill } from "../lib/tauri";
import { WorkspaceView } from "./WorkspaceView";

// Stable references: the view reloads its skills whenever `t` or `navigate` changes.
const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  i18n: { t: (key: string) => key, i18n: { language: "en" } },
  navigate: () => {},
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("react-i18next", () => ({ useTranslation: () => mocks.i18n }));
vi.mock("react-router-dom", () => ({ useParams: () => ({ agentKey: "codex" }), useNavigate: () => mocks.navigate }));
vi.mock("../context/AppContext", () => ({ useApp: () => app, useOptionalApp: () => app }));

const app = {
  tools: [{
    key: "codex", display_name: "Codex", installed: true, enabled: true, category: "coding",
    skills_dir: "/codex", also_reads: ["/shared"], extra_scan_dirs: [], read_by: [],
  }],
  managedSkills: [], presets: [], refreshManagedSkills: vi.fn(), refreshTools: vi.fn(),
};

const skill = (name: string, more: Partial<ProjectSkill> = {}) => ({
  name, dir_name: name, relative_path: name, description: null, path: `/${name}`,
  files: ["SKILL.md"], enabled: true, agent: "codex", agent_display_name: "Codex",
  tags: [], in_center: false, sync_status: "project_only", center_skill_id: null, ...more,
}) as unknown as ProjectSkill;

afterEach(cleanup);

it("lists duplicates first and can show only them", async () => {
  const scanned = [
    skill("a-own"),
    skill("twice", { duplicate_of: "/shared" }),
    skill("a-shared", { shared_from: "/shared" }),
    skill("twice", { shared_from: "/shared", duplicate_of: "/codex" }),
  ];
  mocks.invoke.mockImplementation(async (cmd: string) => cmd === "get_global_local_skills" ? scanned : []);
  const node = mount(<WorkspaceView />);
  await act(async () => {});
  const cards = () => [...node.querySelectorAll("h3")].map((h) => h.textContent);
  expect(cards()).toEqual(["twice", "a-own", "twice", "a-shared"]);
  expect(node.textContent).toContain("globalWorkspace.localSkills.duplicateBanner");

  await act(async () => {
    [...node.querySelectorAll("button")]
      .find((b) => b.textContent!.includes("globalWorkspace.localSkills.sourceDuplicate"))!.click();
  });
  expect(cards()).toEqual(["twice", "twice"]);
});
