# SoutraFood | Anti-Food-Waste B2B/B2C Marketplace

![Python](https://img.shields.io/badge/Python-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-SQLAlchemy_2.0-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-Vite_+_Tailwind-61DAFB?style=flat-square&logo=react&logoColor=black)
![Tests](https://img.shields.io/badge/Tests-111_Pytest_+_Locust-2ea44f?style=flat-square)

**SoutraFood** is a two-sided **anti-food-waste marketplace** connecting local bakeries, restaurants, and groceries with nearby consumers through discounted *"surprise baskets"*.

It ships two distinct role-scoped interfaces:
- **B2B Partner Dashboard**: Merchant inventory management, basket scheduling, cashier pickup validation, and analytics.
- **B2C Consumer Experience**: Neighborhood discovery, reservation flow, and pickup confirmation.

---

## Architecture

```mermaid
flowchart LR
    B2B["Partner Dashboard<br/>(Cashier & Manager Roles)"] --> API["FastAPI REST API<br/>(JWT · RBAC · slowapi Rate Limit)"]
    B2C["Consumer Web App<br/>(React + Vite + Tailwind)"] --> API
    API --> ORM["SQLAlchemy 2.0 + Pydantic v2"]
    ORM --> PG[("PostgreSQL")]
    TEST["Pytest (111 tests) + Locust Load Suite"] -.-> API
```

---

## Key Engineering Highlights

- **Role-Based Access Control & Hardened Auth**: Stateless JWT authentication (`PyJWT`), `bcrypt` password hashing, and per-endpoint rate limiting via `slowapi`.
- **Tested Under Load**: Backed by **111 automated `pytest` unit & integration tests** plus a `locustfile.py` load-testing suite validating concurrency under peak pickup windows.
- **Production Operations Mindset**: Includes runbooks, architecture decision records (`docs/DECISIONS.md`), security audit documentation, and strict port registry discipline.

---

## Development Timeline & Metrics

| Metric | Value |
|---|---|
| **Development Window** | Apr 2026 – Dec 2026 |
| **Active Build Days** | 11 focused engineering days |
| **Commit History** | 82 structured commits |
| **Test Coverage** | 111 `pytest` tests + Locust load tests |
| **Role** | Solo Architect & Full-Stack Engineer |

---

## Tech Stack

- **Backend**: Python, FastAPI, Uvicorn, SQLAlchemy 2.0, PostgreSQL (`psycopg2-binary`), Pydantic v2, PyJWT, bcrypt, `slowapi`
- **Frontend**: React, Vite, Tailwind CSS
- **Testing & QA**: `pytest` (111 tests), `Locust` load testing, `gitleaks`

---

## Local Setup

```bash
# Backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload

# Run Test Suite
pytest
```

---

## Author

Built by **Yannick Sica** | Full-Stack Engineer & AI-Native Solo Builder (Abidjan, Côte d'Ivoire).
