#!/bin/sh
set -eu

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  node --import tsx src/db/migrate.ts
fi

exec node --import tsx src/index.ts
