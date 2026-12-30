"""Print the OpenAPI schema as JSON.

Usage: uv run python -m app.export_openapi > ../frontend/openapi.json

The frontend generates its TypeScript types from this file.
"""

import json
import sys

from app.main import app


def main() -> None:
    json.dump(app.openapi(), sys.stdout, indent=2, sort_keys=True)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
