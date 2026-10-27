import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { openapi } from "../src/openapi.js";

test("OpenAPI export matches the live spec and every schema reference resolves", async () => {
  const artifact = JSON.parse(
    await readFile(new URL("../docs/openapi.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(artifact, JSON.parse(JSON.stringify(openapi)));
  assert.equal(openapi.openapi, "3.1.0");
  let operations = 0;
  for (const [path, methods] of Object.entries(openapi.paths)) {
    for (const operation of Object.values(methods)) {
      operations++;
      assert.ok(operation.responses["200"], path);
      if (path.includes("{id}")) {
        assert.ok(
          "parameters" in operation &&
            operation.parameters?.some(
              (param) =>
                "name" in param && param.name === "id" && "required" in param && param.required,
            ),
          path,
        );
      }
    }
  }
  const routes = await readFile(new URL("../src/routes.ts", import.meta.url), "utf8");
  const resources = [...routes.matchAll(/api\.(get|post|patch|delete)\(\s*"([^"]+)"/g)];
  const documented = openapi.paths as Record<string, Record<string, unknown>>;
  for (const [, method, resource] of resources) {
    const path = `/api/v1${resource.replace(/:([a-z]+)/g, "{$1}")}`;
    assert.ok(documented[path]?.[method], `${method.toUpperCase()} ${path}`);
  }
  assert.equal(operations, resources.length + 2);
  function checkReferences(value: unknown) {
    if (!value || typeof value !== "object") return;
    if ("$ref" in value && typeof value.$ref === "string") {
      assert.match(value.$ref, /^#\/components\/schemas\//);
      assert.ok(openapi.components.schemas[value.$ref.split("/").at(-1)!], value.$ref);
    }
    Object.values(value).forEach(checkReferences);
  }
  checkReferences(openapi);
});
