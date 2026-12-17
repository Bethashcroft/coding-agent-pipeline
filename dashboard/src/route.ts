export type Route = { page: "home" } | { page: "evalRun"; id: number } | { page: "taskRun"; id: number } | { page: "notFound" };

export const runIdPattern = /^[1-9]\d{0,8}$/;

export const links = {
  home: "#/",
  evalRun: (id: number) => `#/eval-runs/${id}`,
  taskRun: (id: number) => `#/task-runs/${id}`,
};

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, "");
  if (path === "") return { page: "home" };

  const [kind, id, ...rest] = path.split("/");
  if (rest.length > 0 || !id || !runIdPattern.test(id)) return { page: "notFound" };
  if (kind === "eval-runs") return { page: "evalRun", id: Number(id) };
  if (kind === "task-runs") return { page: "taskRun", id: Number(id) };
  return { page: "notFound" };
}
