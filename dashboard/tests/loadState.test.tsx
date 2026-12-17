import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LoadState } from "../src/Loaded.tsx";

const render = (data: string) => <p>{data}</p>;

test("names the page while it loads", () => {
  const html = renderToStaticMarkup(<LoadState loaded={{ state: "loading" }} heading="Task run 99" render={render} />);

  expect(html).toContain("<h1>Task run 99</h1>");
  expect(html).toContain('role="status"');
});

test("names the page and leads back when it can't load", () => {
  const html = renderToStaticMarkup(<LoadState loaded={{ state: "failed", message: "There is no task run 99." }} heading="Task run 99" render={render} />);

  expect(html).toContain("<h1>Task run 99</h1>");
  expect(html).toContain('role="alert"');
  expect(html).toContain("There is no task run 99.");
  expect(html).toContain('href="#/"');
});

test("adds no heading inside a page that already has one", () => {
  const html = renderToStaticMarkup(<LoadState<string> loaded={{ state: "failed", message: "MySQL is down." }} render={render} />);

  expect(html).not.toContain("<h1>");
  expect(html).not.toContain('href="#/"');
});

test("shows the data once it has loaded", () => {
  expect(renderToStaticMarkup(<LoadState loaded={{ state: "loaded", data: "Done" }} heading="Task run 1" render={render} />)).toBe("<p>Done</p>");
});
