// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, cleanup } from "../test-utils/mount";
import type { ManagedSkill, ProjectSkill } from "../lib/tauri";
import { WorkspaceView } from "./WorkspaceView";
import { CODING_WORKSPACE_CONFIG } from "./workspaceConfigs";

// Stable references: the view reloads its skills whenever `t` or `navigate` changes.
const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  i18n: { t: (key: string) => key, i18n: { language: "zh" } },
  navigate: () => {},
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke: mocks.invoke }));
vi.mock("react-i18next", () => ({
  useTranslation: () => mocks.i18n,
}));
vi.mock("react-router-dom", () => ({
  useParams: () => ({ agentKey: "claude_code" }),
  useNavigate: () => mocks.navigate,
  Navigate: () => null,
}));
vi.mock("../context/AppContext", () => ({ useApp: () => app, useOptionalApp: () => app }));

const library: ManagedSkill[] = [
  { id: "with-note", note: "把项目知识存成持久页面" },
  { id: "no-note", note: "" },
].map(({ id, note }) => ({
  id, name: id, description: id, source_type: "git", source_ref: null,
  source_ref_resolved: null, source_subpath: null, source_branch: null,
  source_revision: null, remote_revision: null, update_status: "up_to_date",
  last_checked_at: null, last_check_error: null, central_path: `/fixture/${id}`,
  enabled: true, created_at: 0, updated_at: 0, status: "ok",
  targets: [{ tool: "claude_code" }], preset_ids: [], tags: [], note,
})) as unknown as ManagedSkill[];

const local: ProjectSkill[] = ["with-note", "no-note"].map((id) => ({
  name: id, dir_name: id, relative_path: id, description: `English ${id}`,
  path: `/agent/${id}`, files: ["SKILL.md"], enabled: true, agent: "claude_code",
  agent_display_name: "Claude Code", tags: [], in_center: true, sync_status: "in_sync",
  center_skill_id: id,
}));

const app = {
  tools: [{
    key: "claude_code", display_name: "Claude Code", installed: true, enabled: true,
    category: "coding", skills_dir: "/agent", is_custom: false, also_reads: [], extra_dirs: [],
  }],
  managedSkills: library, presets: [], refreshManagedSkills: vi.fn(), refreshTools: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.invoke.mockImplementation(async (cmd: string) => {
    if (cmd === "get_global_local_skills") return local;
    if (cmd === "get_settings") return null;
    return [];
  });
});
afterEach(() => { cleanup(); localStorage.clear(); });

describe.each(["grid", "list"] as const)("WorkspaceView %s cards", (mode) => {
  it("shows the library note in place of the description, which moves to the tooltip", async () => {
    localStorage.setItem("skills-manager.skillViewMode", mode);
    const node = mount(<WorkspaceView config={CODING_WORKSPACE_CONFIG} />);
    await act(async () => {});

    const noted = Array.from(node.querySelectorAll("p")).find((p) => p.textContent === "把项目知识存成持久页面");
    expect(noted?.getAttribute("title")).toBe("English with-note");
    expect(node.textContent).not.toContain("English with-note");

    const plain = Array.from(node.querySelectorAll("p")).find((p) => p.textContent === "English no-note");
    expect(plain).toBeTruthy();
    expect(plain!.hasAttribute("title")).toBe(false);
  });
});
