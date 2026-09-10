#!/usr/bin/env bash
# Portes obligatoires avant push (00-code-quality-core.md §9) : tests,
# scan de secrets, audit de dépendances. Le pre-commit (gitleaks seul) reste
# rapide pour chaque commit ; la suite complète, plus lente, tourne ici.
set -uo pipefail

cd "$(dirname "$0")/.."
FAILED=0

echo "--- pytest ---"
venv/bin/python -m pytest -q
if [ $? -ne 0 ]; then
  echo "Tests en échec — push bloqué."
  FAILED=1
fi

echo "--- gitleaks ---"
gitleaks detect --source . -v --no-git=false
if [ $? -ne 0 ]; then
  echo "gitleaks a détecté un secret potentiel — push bloqué."
  FAILED=1
fi

echo "--- pip-audit ---"
venv/bin/python -m pip_audit -r requirements.txt
if [ $? -ne 0 ]; then
  echo "pip-audit a signalé une vulnérabilité — push bloqué."
  FAILED=1
fi

exit $FAILED
