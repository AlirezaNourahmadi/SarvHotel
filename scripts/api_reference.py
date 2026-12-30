"""Build the endpoint index from the checked-in OpenAPI contract."""

from pathlib import Path
import yaml

schema = yaml.safe_load(Path("docs/openapi.yaml").read_text())
rows = [
    "# Version 1 API reference",
    "",
    "Use the schema or Swagger UI for request bodies, response fields and token input. Example identifiers and dates refer to fictional test records. Dates are ISO 8601 and simulated prices are integer toman.",
    "",
    "| Method | Route | Operation | Responses |",
    "|---|---|---|---|",
]
for path, methods in schema["paths"].items():
    for method, op in methods.items():
        if isinstance(op, dict) and "operationId" in op:
            rows.append(
                f"| {method.upper()} | `{path}` | {op['operationId']} | {', '.join(op['responses'])} |"
            )
Path("docs/api-reference.md").write_text("\n".join(rows) + "\n")
