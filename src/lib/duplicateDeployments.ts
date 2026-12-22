import { toast } from "sonner";
import i18n from "i18next";
import { compactHomePath, formatList } from "../utils";
import * as api from "./tauri";

/**
 * After a deploy, say when a skill is now in two folders an agent reads, e.g.
 * `~/.codex/skills` and the shared `~/.agents/skills` (#696). Most agents load
 * it once, but undeploying one copy then leaves the other in use.
 * Best-effort and non-blocking: the deploy has already happened.
 */
export async function warnDuplicateDeployments(skillIds: string[], tools: string[]) {
  if (skillIds.length === 0 || tools.length === 0) return;
  let duplicates: api.DuplicateDeployment[];
  try {
    duplicates = await api.findDuplicateDeployments(skillIds, tools);
  } catch (error) {
    // The deploy itself succeeded; a check that could not run is not an error for the user.
    console.warn("Duplicate deployment check failed:", error);
    return;
  }
  // Best-effort: an empty answer (upstream test mocks resolve to null) means nothing to say.
  if (!duplicates?.length) return;

  const unique = (values: string[]) => [...new Set(values)];
  const lang = i18n.language;
  const skills = unique(duplicates.map((d) => d.skill_name));
  toast.warning(
    i18n.t("common.duplicateDeployment", {
      agents: formatList(unique(duplicates.map((d) => d.agent_name)), lang),
      skills: formatList(skills.slice(0, 3), lang) + (skills.length > 3 ? " …" : ""),
      dirs: formatList(unique(duplicates.flatMap((d) => d.dirs).map(compactHomePath)), lang),
    }),
    { duration: 10000 }
  );
}
